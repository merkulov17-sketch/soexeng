const recent = new Map();
const allowedOrigins = new Set(['https://soexeng.com', 'https://www.soexeng.com']);
const languages = new Set(['en', 'zh']);

const response = (status, body) =>
  Response.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
  });

export async function handleRfq(request, env, deliver) {
  if (request.method !== 'POST') return response(405, { success: false, code: 'method_not_allowed' });

  const origin = request.headers.get('Origin');
  if (!origin || !allowedOrigins.has(origin)) return response(403, { success: false, code: 'invalid_origin' });

  if (!(request.headers.get('Content-Type') || '').toLowerCase().startsWith('application/json')) {
    return response(415, { success: false, code: 'json_required' });
  }
  if (Number(request.headers.get('Content-Length')) > 65536) {
    return response(413, { success: false, code: 'request_too_large' });
  }

  let data;
  try {
    const reader = request.body.getReader();
    const chunks = [];
    let total = 0;
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > 65536) {
        await reader.cancel();
        return response(413, { success: false, code: 'request_too_large' });
      }
      chunks.push(value);
    }
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    data = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return response(400, { success: false, code: 'invalid_request' });
  }

  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return response(400, { success: false, code: 'invalid_request' });
  }
  if (data._honey) return response(400, { success: false, code: 'invalid_request' });

  const rawScope = typeof data.scope === 'string' ? data.scope : data.msg;
  const cleaned = {};
  for (const [field, value, limit] of [
    ['name', data.name, 150],
    ['company', data.company, 200],
    ['email', data.email, 254],
    ['scope', rawScope, 10000],
  ]) {
    if (typeof value !== 'string' || !value.trim() || value.length > limit) {
      return response(400, { success: false, code: 'invalid_fields' });
    }
    cleaned[field] = value.trim();
  }

  // Only a plain ASCII mailbox is accepted as a header value; no display names or CR/LF.
  if (!/^[A-Za-z0-9.!#$%&'*+\/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?\.[A-Za-z]{2,}$/.test(cleaned.email)) {
    return response(400, { success: false, code: 'invalid_email' });
  }

  for (const [field, key, limit] of [
    ['phone', 'phone', 60],
    ['project_location', 'project_location', 200],
    ['package', 'package', 200],
    ['page_url', '_url', 300],
  ]) {
    const value = data[key];
    if (value !== undefined && value !== '') {
      if (typeof value !== 'string' || value.length > limit) {
        return response(400, { success: false, code: 'invalid_fields' });
      }
      cleaned[field] = value.trim();
    }
  }

  cleaned.package = cleaned.package || 'General enquiry';
  cleaned.language = languages.has(data.language) ? data.language : 'en';

  if (typeof env.MAIL_APP_PASSWORD !== 'string' || !env.MAIL_APP_PASSWORD.trim()) {
    return response(503, { success: false, code: 'mail_unavailable' });
  }

  // Best-effort per-instance throttle. The recipient and SMTP account are fixed in code.
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const now = Date.now();
  const recentTimes = (recent.get(ip) || []).filter((t) => now - t < 60000);
  if (recentTimes.length >= 5) return response(429, { success: false, code: 'rate_limited' });
  recentTimes.push(now);
  recent.set(ip, recentTimes);
  if (recent.size > 3000) recent.delete(recent.keys().next().value);

  try {
    const reference = await deliver(env.MAIL_APP_PASSWORD, cleaned);
    return response(200, { success: true, reference });
  } catch {
    // Do not expose SMTP replies, credentials or enquiry content to logs or clients.
    return response(502, { success: false, code: 'delivery_failed' });
  }
}
