const { supabase, resolveUserId } = require('./_supabase');

module.exports = async (req, res) => {
  try {
    const lineUserId = await resolveUserId(req);
    const cleanSerial = String(req.query.code || '').trim().toUpperCase();
    if (!cleanSerial) return res.status(400).json({ error: 'กรุณาระบุรหัสประจำเล่ม' });

    const { data: serialRow, error } = await supabase
      .from('book_serials')
      .select('*, book_templates(*)')
      .eq('serial_code', cleanSerial)
      .maybeSingle();

    if (error) throw error;
    if (!serialRow) return res.status(404).json({ error: 'ไม่พบรหัสหนังสือนี้ในระบบ' });

    const isOwnedByOther = Boolean(serialRow.claimed_by_line_id && serialRow.claimed_by_line_id !== lineUserId);
    const { data: existing } = await supabase
      .from('score_attempts')
      .select('*')
      .eq('serial_code', cleanSerial)
      .maybeSingle();

    return res.status(200).json({
      serial: serialRow.serial_code,
      book: serialRow.book_templates,
      claimedByMe: serialRow.claimed_by_line_id === lineUserId,
      isOwnedByOther,
      existingAttempt: (!isOwnedByOther && existing) ? existing : null
    });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
};
