const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function resolveUserId(req, bodyIdToken) {
  const token = bodyIdToken || req.headers.authorization?.replace('Bearer ', '');
  const clientId = req.headers['x-bb-client-id'];

  if (token && process.env.LINE_LOGIN_CHANNEL_ID) {
    const params = new URLSearchParams();
    params.append('id_token', token);
    params.append('client_id', process.env.LINE_LOGIN_CHANNEL_ID);
    const res = await fetch('https://api.line.me/oauth2/v2.1/verify', {
      method: 'POST',
      body: params
    });
    if (!res.ok) throw new Error('Invalid LINE ID Token');
    const data = await res.json();
    return data.sub;
  }

  if (clientId && String(clientId).trim().length >= 6) {
    return 'web_' + String(clientId).trim().slice(0, 64);
  }

  throw new Error('กรุณาเปิดผ่านลิงก์ LINE หรือระบุรหัสผู้ใช้งาน');
}

module.exports = { supabase, resolveUserId };
