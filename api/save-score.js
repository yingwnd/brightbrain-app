const { supabase, resolveUserId } = require('./_supabase');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const { idToken, serialCode, scores } = req.body;
    const lineUserId = await resolveUserId(req, idToken);
    const cleanSerial = String(serialCode || '').trim().toUpperCase();

    await supabase.from('users').upsert({ line_user_id: lineUserId }, { onConflict: 'line_user_id' });

    const { data: serialRow, error: sErr } = await supabase
      .from('book_serials')
      .select('*, book_templates(*)')
      .eq('serial_code', cleanSerial)
      .single();

    if (sErr || !serialRow) {
      return res.status(404).json({ error: 'ไม่พบรหัสหนังสือนี้ในระบบ กรุณาตรวจสอบอีกครั้งค่ะ' });
    }

    if (serialRow.claimed_by_line_id && serialRow.claimed_by_line_id !== lineUserId) {
      return res.status(403).json({ error: 'รหัสนี้ถูกลงทะเบียนกับบัญชี LINE อื่นแล้ว ไม่สามารถใช้ซ้ำได้ค่ะ' });
    }

    if (!serialRow.claimed_by_line_id) {
      await supabase
        .from('book_serials')
        .update({ claimed_by_line_id: lineUserId, claimed_at: new Date().toISOString() })
        .eq('serial_code', cleanSerial);
    }

    const { data: existing } = await supabase
      .from('score_attempts')
      .select('attempt_id, edit_count')
      .eq('serial_code', cleanSerial)
      .maybeSingle();

    if (existing && existing.edit_count >= 1) {
      return res.status(403).json({ error: 'รหัสนี้ใช้สิทธิ์แก้ไขคะแนนครบ 1 ครั้งแล้ว ไม่สามารถแก้ไขเพิ่มเติมได้ค่ะ' });
    }

    const tpl = serialRow.book_templates;
    const payload = {
      line_user_id: lineUserId,
      serial_code: cleanSerial,
      book_code: serialRow.book_code,
      s1_score: Math.min(Number(scores.s1 || 0), tpl.s1_max),
      s2_score: Math.min(Number(scores.s2 || 0), tpl.s2_max),
      s3_score: Math.min(Number(scores.s3 || 0), tpl.s3_max),
      s4_score: Math.min(Number(scores.s4 || 0), tpl.s4_max),
      s5_score: Math.min(Number(scores.s5 || 0), tpl.s5_max),
      s6_score: Math.min(Number(scores.s6 || 0), tpl.s6_max),
      s7_score: Math.min(Number(scores.s7 || 0), tpl.s7_max),
      s8_score: Math.min(Number(scores.s8 || 0), tpl.s8_max),
      edit_count: existing ? existing.edit_count + 1 : 0,
      updated_at: new Date().toISOString()
    };

    const { error: saveErr } = await supabase
      .from('score_attempts')
      .upsert(payload, { onConflict: 'serial_code' });

    if (saveErr) throw saveErr;
    return res.status(200).json({ ok: true, mode: existing ? 'updated' : 'created', editCount: payload.edit_count });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
};
