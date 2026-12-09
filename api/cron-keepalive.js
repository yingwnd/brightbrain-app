const { supabase } = require('./_supabase');

module.exports = async (req, res) => {
  const { count, error } = await supabase
    .from('book_templates')
    .select('*', { count: 'exact', head: true });
  if (error) return res.status(500).json({ error: error.message });
  return res.status(200).json({ status: 'alive', templates: count });
};
