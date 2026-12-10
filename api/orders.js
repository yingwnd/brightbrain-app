const { supabase } = require('./_supabase');

function checkPin(req) {
  const expected = process.env.ADMIN_PIN || 'bb2026';
  const provided = req.headers['x-admin-pin'] || (req.query && req.query.pin) || (req.body && req.body.pin);
  return provided === expected;
}

module.exports = async (req, res) => {
  if (!checkPin(req)) {
    return res.status(401).json({ error: 'รหัสแอดมินไม่ถูกต้อง' });
  }
  try {
    if (req.method === 'GET') {
      const { data, error } = await supabase
        .from('orders')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100);
      if (error) throw error;
      return res.status(200).json({ orders: data || [] });
    }

    if (req.method === 'POST') {
      const { action, order_ref } = req.body || {};
      if (!order_ref) return res.status(400).json({ error: 'Missing order_ref' });

      if (action === 'mark_shipped') {
        // จัดส่งเสร็จแล้ว: อัปเดตสถานะเป็น shipped และลบรูปสลิปออกจากฐานข้อมูลทันที
        const { error } = await supabase
          .from('orders')
          .update({ status: 'shipped', slip_image: null })
          .eq('order_ref', order_ref);
        if (error) throw error;
        return res.status(200).json({ ok: true });
      }

      if (action === 'delete_order') {
        const { error } = await supabase
          .from('orders')
          .delete()
          .eq('order_ref', order_ref);
        if (error) throw error;
        return res.status(200).json({ ok: true });
      }

      return res.status(400).json({ error: 'Unknown action' });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
};
