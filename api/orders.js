const { supabase } = require('./_supabase');

function checkPin(req) {
  const expected = process.env.ADMIN_PIN || 'bb2026';
  const provided = req.headers['x-admin-pin'] || (req.query && req.query.pin) || (req.body && req.body.pin);
  return provided === expected;
}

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
      const { action, order_ref, tracking_no } = req.body || {};
      if (!order_ref) return res.status(400).json({ error: 'Missing order_ref' });

      if (action === 'mark_shipped') {
        const { data: orderRow } = await supabase
          .from('orders')
          .select('line_user_id, customer_name')
          .eq('order_ref', order_ref)
          .maybeSingle();

        const updateData = { status: 'shipped', slip_image: null };
        if (tracking_no) updateData.tracking_no = String(tracking_no).trim();

        const { error } = await supabase
          .from('orders')
          .update(updateData)
          .eq('order_ref', order_ref);
        if (error) throw error;

        let pushed = false;
        if (orderRow && orderRow.line_user_id) {
          const trackLine = tracking_no ? `\nเลขพัสดุ: ${tracking_no}` : '';
          const msg = `🚚 จัดส่งชุดข้อสอบ BrightBrain เรียบร้อยแล้วค่ะ!\nเลขออเดอร์: ${order_ref}\nผู้รับ: ${orderRow.customer_name}${trackLine}\n\nเมื่อได้รับหนังสือแล้ว สามารถสแกน QR Code บนใบบันทึกคะแนนเพื่อกรอกคะแนนและดูกราฟ 8 ทักษะได้ทันทีเลยนะคะ 📚✨`;
          pushed = await pushLineMessage(orderRow.line_user_id, msg);
        }
        return res.status(200).json({ ok: true, pushed });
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
