import { connect } from 'cloudflare:sockets';
import { sendSmtp } from '../../lib/smtp.mjs';
import { handleRfq } from '../../lib/rfq-handler.mjs';

export function onRequest({ request, env }) {
  return handleRfq(request, env, (password, data) => sendSmtp(connect, password, data));
}
