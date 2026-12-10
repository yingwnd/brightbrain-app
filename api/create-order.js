const { supabase } = require('./_supabase');

async function pushLineMessage(lineUserId, text) {
  const token = process.env.LINE_CHANNEL_ACCESS_TOKEN;
  if (!token || !lineUserId || lineUserId === 'guest_web') return false;
  try {
    const res = await fetch('https://api.line.me/v2/bot/message/push', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        to: lineUserId,
        messages: [{ type: 'text', text }]
      })
    });
    return res.ok;
  } catch (e) {
    return false;
  }
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const {
      order_ref,
      line_user_id,
      customer_name,
      phone,
      shipping_address,
      delivery_format,
      items,
      total_amount,
      slip_image
    } = req.body || {};

    if (!order_ref || !customer_name || !phone || !items || !total_amount) {
      return res.status(400).json({ error: 'ข้อมูลคำสั่งซื้อไม่ครบถ้วนค่ะ' });
    }

    const { error } = await supabase.from('orders').insert({
      order_ref: String(order_ref),
      line_user_id: String(line_user_id || 'guest_web'),
      customer_name: String(customer_name),
      phone: String(phone),
      shipping_address: String(shipping_address || ''),
      delivery_format: String(delivery_format || 'print'),
      items,
      total_amount: Number(total_amount),
      slip_image: slip_image || null,
      status: 'pending_slip_check'
    });

    if (error) throw error;

    const itemLines = (Array.isArray(items) ? items : [])
      .map(i => `• ${i.label} (฿${Number(i.price).toLocaleString()})`)
      .join('\n');
    const msg = `📦 ได้รับคำสั่งซื้อ BrightBrain แล้วค่ะ\nเลขออเดอร์: ${order_ref}\n${itemLines}\nยอดโอนรวม: ฿${Number(total_amount).toLocaleString()}\nผู้รับ: ${customer_name} (${phone})\nที่อยู่: ${shipping_address}\n\nแอดมินกำลังตรวจสอบสลิปและจัดเตรียมจัดส่งให้นะคะ เมื่อส่งแล้วจะแจ้งเลขพัสดุให้ทราบทางแชทนี้ทันทีค่ะ 😊`;

    const pushed = await pushLineMessage(line_user_id, msg);
    return res.status(200).json({ ok: true, order_ref, pushed });
  } catch (err) {
    return res.status(400).json({ error: err.message || 'บันทึกออเดอร์ไม่สำเร็จ' });
  }
};
