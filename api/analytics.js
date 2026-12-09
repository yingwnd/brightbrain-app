const { supabase, resolveUserId } = require('./_supabase');

module.exports = async (req, res) => {
  try {
    const lineUserId = await resolveUserId(req);

    const { data: attempts, error } = await supabase
      .from('score_attempts')
      .select('*, book_templates(*)')
      .eq('line_user_id', lineUserId)
      .order('submitted_at', { ascending: true });

    if (error) throw error;
    return res.status(200).json({ attempts: attempts || [] });
  } catch (err) {
    return res.status(401).json({ error: err.message });
  }
};
