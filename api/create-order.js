const { supabase } = require('./_supabase');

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
    return res.status(200).json({ ok: true, order_ref });
  } catch (err) {
    return res.status(400).json({ error: err.message || 'บันทึกออเดอร์ไม่สำเร็จ' });
  }
};
