const { supabase } = require('./_supabase');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  try {
    const {
      order_ref,
      line_user_id = 'guest_web',
      customer_name,
      phone,
      email = '',
      shipping_address = '',
      delivery_format = 'pdf',
      items = [],
      total_amount = 0
    } = req.body || {};

    if (!order_ref || !customer_name || !phone || !items.length) {
      return res.status(400).json({ error: 'Missing required order fields' });
    }

    const { data, error } = await supabase
      .from('orders')
      .insert([{
        order_ref,
        line_user_id,
        customer_name,
        phone,
        email,
        shipping_address,
        delivery_format,
        items,
        total_amount,
        status: 'pending_slip_check'
      }])
      .select()
      .single();

    if (error) throw error;
    return res.status(200).json({ ok: true, order: data });
  } catch (err) {
    console.error('create-order error:', err);
    return res.status(500).json({ error: err.message });
  }
};
