import csv, os, secrets, string
from reportlab.graphics.barcode import qr as rl_qr
from reportlab.graphics.shapes import Drawing
from reportlab.graphics import renderPDF
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import cm, mm
from reportlab.pdfgen import canvas
from reportlab.lib import colors
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.utils import ImageReader
from io import BytesIO

# Register fonts
FONT_DIR = "/usr/share/fonts/truetype/noto"
pdfmetrics.registerFont(TTFont("ThaiReg", f"{FONT_DIR}/NotoSansThai-Regular.ttf"))
pdfmetrics.registerFont(TTFont("ThaiBold", f"{FONT_DIR}/NotoSansThai-Bold.ttf"))

CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # No O, 0, I, 1

# Target print counts
TARGETS = {
    "CU01": 300, "CU02": 300, "CU03": 300,
    "CU04": 100, "CU05": 100,
    "CU06": 50,  "CU07": 50,  "CU08": 50, "CU09": 50, "CU10": 50,
    "KU01": 200,
    "KU02": 100, "KU03": 100,
    "KU04": 50,  "KU05": 50,
}

BOOK_NAMES = {
    **{f"CU{i:02d}": f"สาธิตจุฬาฯ ชุดที่ {i}" for i in range(1, 11)},
    **{f"KU{i:02d}": f"สาธิตเกษตรฯ ชุดที่ {i}" for i in range(1, 6)},
}

# 1. Load existing 1500 codes
existing_by_book = {k: [] for k in TARGETS}
seen_codes = set()
with open("artifacts/line_package/sample_serials_1500.csv", encoding="utf-8") as f:
    for row in csv.DictReader(f):
        sc = row["serial_code"].strip()
        bc = row["book_code"].strip()
        seen_codes.add(sc)
        if bc in existing_by_book:
            existing_by_book[bc].append((sc, bc, "Batch01"))

def gen_unique(bc):
    while True:
        suf = "".join(secrets.choice(CHARS) for _ in range(4))
        code = f"BB-{bc}-{suf}"
        if code not in seen_codes:
            seen_codes.add(code)
            return code

# 2. Top up where target > existing, and build active vs reserve lists
master_rows = []
active_rows = []

for bc in list(TARGETS.keys()):
    target = TARGETS[bc]
    pool = existing_by_book[bc]
    while len(pool) < target:
        pool.append((gen_unique(bc), bc, "Batch02"))
    for idx, (sc, b, batch) in enumerate(pool):
        if idx < target:
            status = "printed"
            active_rows.append((sc, b))
        else:
            status = "reserve_unprinted"
        master_rows.append((sc, b, batch, status))

# Save Master Registry & Active 1850 CSV
with open("artifacts/line_package/BrightBrain_Master_Serial_Registry_v2.csv", "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f)
    w.writerow(["serial_code", "book_code", "batch", "print_status"])
    w.writerows(master_rows)

with open("artifacts/line_package/serials_1850_active.csv", "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f)
    w.writerow(["serial_code", "book_code"])
    w.writerows(active_rows)

print(f"Master Registry: {len(master_rows)} codes | Active to print: {len(active_rows)} codes")

# Helper for mixed Thai/Latin drawing in ReportLab
def draw_mixed(c, x, y, text, thai_font, latin_font, size, color_obj):
    c.setFillColor(color_obj)
    runs = []
    cur = ""
    cur_thai = None
    for ch in text:
        is_th = "\u0E00" <= ch <= "\u0E7F"
        if cur_thai is None or is_th == cur_thai:
            cur += ch
            cur_thai = is_th
        else:
            runs.append((cur, cur_thai))
            cur = ch
            cur_thai = is_th
    if cur:
        runs.append((cur, cur_thai))

    cx = x
    for seg, is_th in runs:
        fn = thai_font if is_th else latin_font
        c.setFont(fn, size)
        c.drawString(cx, y, seg)
        cx += pdfmetrics.stringWidth(seg, fn, size)

def draw_mixed_right(c, rx, y, text, thai_font, latin_font, size, color_obj):
    runs = []
    cur = ""
    cur_thai = None
    for ch in text:
        is_th = "\u0E00" <= ch <= "\u0E7F"
        if cur_thai is None or is_th == cur_thai:
            cur += ch
            cur_thai = is_th
        else:
            runs.append((cur, cur_thai))
            cur = ch
            cur_thai = is_th
    if cur:
        runs.append((cur, cur_thai))
    total_w = sum(pdfmetrics.stringWidth(seg, thai_font if is_th else latin_font, size) for seg, is_th in runs)
    draw_mixed(c, rx - total_w, y, text, thai_font, latin_font, size, color_obj)

# 3. Generate PDF (A4, 3x8 = 24 stickers per page, 5.96 x 3.13 cm each)
out_pdf = "artifacts/file_generation/ttl=63d/output/BrightBrain_Serial_Stickers_1850_Batch02.pdf"
c = canvas.Canvas(out_pdf, pagesize=A4)
pw, ph = A4

NAVY = colors.HexColor("#003F5C")
OCEAN = colors.HexColor("#0076A8")
SKY_BG = colors.HexColor("#E3F1FA")
BORDER = colors.HexColor("#94A3B8")
GRAY = colors.HexColor("#64748B")
CHULA_PINK = colors.HexColor("#DB2777")
KASET_GREEN = colors.HexColor("#059669")

cols, rows_per_page = 3, 8
per_page = cols * rows_per_page
stk_w = 5.96 * cm
stk_h = 3.13 * cm
gap_x = 0.45 * cm
gap_y = 0.22 * cm
margin_x = (pw - (cols * stk_w + (cols - 1) * gap_x)) / 2
top_y = ph - 1.55 * cm

# Group active_rows by book_code
grouped = {}
for sc, bc in active_rows:
    grouped.setdefault(bc, []).append(sc)

total_pages = 0
for bc, codes in grouped.items():
    total_for_book = len(codes)
    is_chula = bc.startswith("CU")
    accent = OCEAN
    for start in range(0, total_for_book, per_page):
        chunk = codes[start:start + per_page]
        total_pages += 1
        # Page header
        header_title = f"BrightBrain สติกเกอร์รหัสประจำเล่ม: {BOOK_NAMES[bc]} ({bc})"
        header_right = f"ดวงที่ {start + 1}-{start + len(chunk)} / {total_for_book}"
        draw_mixed(c, margin_x, ph - 1.05 * cm, header_title, "ThaiBold", "Helvetica-Bold", 11, NAVY)
        draw_mixed_right(c, pw - margin_x, ph - 1.05 * cm, header_right, "ThaiReg", "Helvetica", 9.5, GRAY)

        for i, sc in enumerate(chunk):
            r = i // cols
            col = i % cols
            x = margin_x + col * (stk_w + gap_x)
            y = top_y - (r + 1) * stk_h - r * gap_y

            # Dashed cut border
            c.saveState()
            c.setStrokeColor(BORDER)
            c.setLineWidth(0.6)
            c.setDash(3, 2)
            c.roundRect(x, y, stk_w, stk_h, 4, stroke=1, fill=0)
            c.restoreState()

            # Vector QR code via ReportLab
            qr_size = 2.35 * cm
            qrw = rl_qr.QrCodeWidget(f"https://brightbrain.app/?code={sc}")
            b = qrw.getBounds()
            qw = b[2] - b[0]
            qh = b[3] - b[1]
            d = Drawing(qr_size, qr_size, transform=[qr_size/qw, 0, 0, qr_size/qh, 0, 0])
            d.add(qrw)
            renderPDF.draw(d, c, x + 0.25 * cm, y + (stk_h - qr_size) / 2)

            # Text on right of QR
            tx = x + 0.25 * cm + qr_size + 0.22 * cm
            c.setFont("Helvetica-Bold", 8.2)
            c.setFillColor(NAVY)
            c.drawString(tx, y + stk_h - 0.62 * cm, "BrightBrain")

            draw_mixed(c, tx, y + stk_h - 1.08 * cm, BOOK_NAMES[bc], "ThaiBold", "Helvetica-Bold", 7.8, OCEAN)

            # Serial pill box
            pill_w = stk_w - (tx - x) - 0.22 * cm
            pill_h = 0.56 * cm
            pill_y = y + 0.72 * cm
            c.setFillColor(SKY_BG)
            c.roundRect(tx, pill_y, pill_w, pill_h, 3, stroke=0, fill=1)
            c.setFont("Helvetica-Bold", 7.5)
            c.setFillColor(NAVY)
            c.drawCentredString(tx + pill_w / 2, pill_y + 0.19 * cm, sc)

            draw_mixed(c, tx, y + 0.28 * cm, "สแกนหรือกรอกรหัส 1 เล่ม/บัญชี", "ThaiReg", "Helvetica", 6.2, GRAY)

        c.showPage()

c.save()
print(f"Saved {out_pdf} with {total_pages} pages.")
