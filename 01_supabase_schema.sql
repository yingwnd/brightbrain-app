-- BrightBrain LINE OA + LIFF Analytics Schema (PostgreSQL / Supabase)
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. ตารางผู้ใช้งาน (ผูกกับ LINE User ID หรือ Client ID อัตโนมัติ)
CREATE TABLE IF NOT EXISTS users (
  line_user_id TEXT PRIMARY KEY,
  child_nickname TEXT DEFAULT '',
  target_school TEXT DEFAULT 'both', -- 'chula', 'kaset', 'both'
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. ตารางแม่แบบจำนวนข้อเต็มของหนังสือแต่ละรุ่น
CREATE TABLE IF NOT EXISTS book_templates (
  book_code TEXT PRIMARY KEY, -- เช่น CU01..CU10, KU01..KU05, LS11..LS15
  series TEXT NOT NULL,       -- 'chula', 'kaset', 'skyblue'
  title TEXT NOT NULL,
  total_questions INT NOT NULL,
  s1_max INT DEFAULT 0,
  s2_max INT DEFAULT 0,
  s3_max INT DEFAULT 0,
  s4_max INT DEFAULT 0,
  s5_max INT DEFAULT 0,
  s6_max INT DEFAULT 0,
  s7_max INT DEFAULT 0,
  s8_max INT DEFAULT 0
);

-- Pre-seed Chula Set 01-10 & Kaset Set 01-05 & Listening L1 Set 01-05
INSERT INTO book_templates (book_code, series, title, total_questions, s1_max, s2_max, s3_max, s4_max, s5_max, s6_max, s7_max, s8_max)
SELECT
  'CU' || LPAD(g::TEXT, 2, '0'),
  'chula',
  'แนวข้อสอบสาธิตจุฬาฯ ชุดที่ ' || g,
  30, 5, 4, 3, 5, 4, 4, 2, 3
FROM generate_series(1, 10) AS g
ON CONFLICT (book_code) DO NOTHING;

INSERT INTO book_templates (book_code, series, title, total_questions, s1_max, s2_max, s3_max, s4_max, s5_max, s6_max, s7_max, s8_max)
SELECT
  'KU' || LPAD(g::TEXT, 2, '0'),
  'kaset',
  'แนวข้อสอบสาธิตเกษตรฯ ชุดที่ ' || g,
  40, 5, 4, 5, 2, 7, 5, 6, 6
FROM generate_series(1, 5) AS g
ON CONFLICT (book_code) DO NOTHING;

INSERT INTO book_templates (book_code, series, title, total_questions, s1_max, s2_max, s3_max, s4_max, s5_max, s6_max, s7_max, s8_max)
SELECT
  'LS1' || g::TEXT,
  'skyblue',
  'ทักษะการฟังและจับใจความ Level 1 ชุดที่ ' || g,
  10, 0, 0, 0, 0, 0, 10, 0, 0
FROM generate_series(1, 5) AS g
ON CONFLICT (book_code) DO NOTHING;

-- 3. ตารางรหัสประจำเล่ม (ล็อก 1 รหัสต่อ 1 บัญชี)
CREATE TABLE IF NOT EXISTS book_serials (
  serial_code TEXT PRIMARY KEY, -- เช่น BB-CU01-DSS5
  book_code TEXT NOT NULL REFERENCES book_templates(book_code),
  claimed_by_line_id TEXT REFERENCES users(line_user_id),
  claimed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_serials_owner ON book_serials(claimed_by_line_id);

-- 4. ตารางประวัติการกรอกและแก้ไขคะแนน
CREATE TABLE IF NOT EXISTS score_attempts (
  attempt_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  line_user_id TEXT NOT NULL REFERENCES users(line_user_id),
  serial_code TEXT UNIQUE NOT NULL REFERENCES book_serials(serial_code),
  book_code TEXT NOT NULL REFERENCES book_templates(book_code),
  s1_score INT NOT NULL DEFAULT 0,
  s2_score INT NOT NULL DEFAULT 0,
  s3_score INT NOT NULL DEFAULT 0,
  s4_score INT NOT NULL DEFAULT 0,
  s5_score INT NOT NULL DEFAULT 0,
  s6_score INT NOT NULL DEFAULT 0,
  s7_score INT NOT NULL DEFAULT 0,
  s8_score INT NOT NULL DEFAULT 0,
  total_correct INT GENERATED ALWAYS AS (s1_score + s2_score + s3_score + s4_score + s5_score + s6_score + s7_score + s8_score) STORED,
  edit_count INT NOT NULL DEFAULT 0,
  submitted_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_attempts_user ON score_attempts(line_user_id);

-- 5. ตารางคำสั่งซื้อตรง (PromptPay QR Checkout)
CREATE TABLE IF NOT EXISTS orders (
  order_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_ref TEXT UNIQUE NOT NULL,
  line_user_id TEXT DEFAULT 'guest_web',
  customer_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT DEFAULT '',
  shipping_address TEXT DEFAULT '',
  delivery_format TEXT NOT NULL DEFAULT 'pdf',
  items JSONB NOT NULL,
  total_amount INT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending_slip_check',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_orders_ref ON orders(order_ref);
