import csv, random, string

random.seed(2026)
CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789" # omit confusing O, 0, I, 1

def gen_code(prefix, existing):
    while True:
        suffix = "".join(random.choices(CHARS, k=4))
        code = f"BB-{prefix}-{suffix}"
        if code not in existing:
            existing.add(code)
            return code

rows = []
seen = set()
for i in range(1, 11):
    bc = f"CU{i:02d}"
    for _ in range(100):
        rows.append((gen_code(bc, seen), bc))

for i in range(1, 6):
    bc = f"KU{i:02d}"
    for _ in range(100):
        rows.append((gen_code(bc, seen), bc))

with open("sample_serials_1500.csv", "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f)
    w.writerow(["serial_code", "book_code"])
    w.writerows(rows)

print(f"Generated {len(rows)} unique serial codes -> sample_serials_1500.csv")
