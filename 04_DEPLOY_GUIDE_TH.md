# คู่มือเชื่อมต่อระบบ BrightBrain QR + ฐานข้อมูลวิเคราะห์คะแนน (พร้อมใช้งานใน LINE)

## ภาพรวมไฟล์ทั้งหมดที่จัดเตรียมไว้ให้แล้ว
- **ไฟล์สติกเกอร์พร้อมปริ้น**: `BrightBrain_Serial_Stickers_1850_Batch02.pdf` (1,850 ดวง, 78 หน้า A4 — **ไม่ต้องเจน QR เอง** สั่งปริ้นไดคัท 6×3 ซม. ได้เลย)
- **ไฟล์ฐานข้อมูลรหัส**: `serials_1850_active.csv` (1,850 รหัสที่ตรงกับสติกเกอร์ทุกดวง) และ `BrightBrain_Master_Serial_Registry_v2.csv` (2,200 รหัส รวมสำรอง 350 ดวง)

---

## ขั้นตอนที่ 1: สร้างฐานข้อมูลฟรีบน Supabase (5 นาที)
1. สมัครฟรีที่ https://supabase.com -> กด **New Project** (เลือก Region: Singapore)
2. เข้าเมนู **SQL Editor** -> ก๊อปปี้โค้ดทั้งหมดจากไฟล์ `01_supabase_schema.sql` มาวาง แล้วกด **Run**
3. เข้าเมนู **Table Editor** -> เลือกตาราง `book_serials` -> กด **Insert -> Import data from CSV** -> อัปโหลดไฟล์ **`serials_1850_active.csv`** (ระบบจะนำเข้ารหัสทั้ง 1,850 ดวงทันที)
4. เข้า **Project Settings -> API** แล้วก๊อปปี้ค่า:
   - `Project URL` (ใส่ใน `SUPABASE_URL`)
   - `service_role` secret key (ใส่ใน `SUPABASE_SERVICE_ROLE_KEY`)

## ขั้นตอนที่ 2: เปิดเว็บกรอกคะแนนออนไลน์ฟรีบน Vercel (3 นาที)
1. อัปโหลดไฟล์ทั้งหมดในแพ็กเกจนี้ขึ้น GitHub (หรือลากโฟลเดอร์ขึ้น Vercel CLI)
2. เข้า https://vercel.com -> กด **Add New Project** -> เลือก Repo แล้วกด **Deploy**
3. เข้า **Settings -> Environment Variables** แล้วเพิ่ม 2 ค่าจากขั้นตอนที่ 1:
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
4. กด **Redeploy** -> คุณจะได้ลิงก์เว็บใช้งานจริง เช่น `https://brightbrain-app.vercel.app`

## ขั้นตอนที่ 3: นำลิงก์ไปแปะใน LINE ใช้งานได้ทันที!
- **ใช้งานแบบเร็วที่สุด (ยังไม่ต้องตั้งค่า LINE Developers)**:
  - นำลิงก์ `https://brightbrain-app.vercel.app/?tab=entry` ไปแปะในปุ่ม Rich Menu ("กรอกคะแนน") หรือส่งให้ผู้ปกครองในแชท LINE ได้เลย
  - นำลิงก์ `https://brightbrain-app.vercel.app/?tab=dashboard` ไปแปะในปุ่ม Rich Menu ("ดูกราฟพัฒนาการ")
  - ส่วนลูกค้าที่สแกน QR Code จากสติกเกอร์ จะถูกพาเข้าหน้ากรอกคะแนนพร้อมดึงรหัสเล่มอัตโนมัติ (`?code=BB-CU01-XXXX`)
- **อัปเกรดเป็น LINE LIFF เต็มรูปแบบ (ทำภายหลังเมื่อพร้อม)**:
  - สร้าง LIFF App ใน https://developers.line.biz -> ใส่ `LINE_LOGIN_CHANNEL_ID` ใน Vercel และใส่ `LIFF_ID` ใน `public/index.html` เพื่อผูกสิทธิ์รหัสหนังสือกับบัญชี LINE โดยตรง
