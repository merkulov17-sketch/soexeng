import assert from 'node:assert/strict';
import { sendSmtp } from '../lib/smtp.mjs';
import { handleRfq } from '../lib/rfq-handler.mjs';

const homeSample = {
  name: 'Иван Петров / 测试',
  company: 'EPC Contractor Ltd',
  email: 'buyer@example.com',
  phone: '+86 138 0000 0000',
  package: 'Steel structures / industrial buildings',
  msg: 'Line one\n.\nLine three',
  language: 'zh',
  _url: 'https://soexeng.com/zh/',
};

const fireSample = {
  name: 'Jane Doe',
  company: 'Industrial EPC',
  email: 'jane@example.com',
  project_location: 'Tashkent, Uzbekistan',
  package: 'Structural steel / factory-applied fire protection / site repair',
  scope: '2,500 t pipe racks with R90 shop-applied PFP, DAP Tashkent.',
  language: 'en',
  _url: 'https://soexeng.com/steel-fire-protection',
};

function server({ deny = false, drop = false } = {}) {
  let c;
  let state = 0;
  let closed = false;
  const writes = [];
  const enc = new TextEncoder();
  const readable = new ReadableStream({
    start(controller) {
      c = controller;
      c.enqueue(enc.encode('220 mail.privateemail.com ESMTP\r\n'));
    },
  });
  const emit = (t) => {
    const bytes = enc.encode(t);
    c.enqueue(bytes.slice(0, 4));
    c.enqueue(bytes.slice(4));
  };
  const writable = new WritableStream({
    write(value) {
      const line = new TextDecoder().decode(value);
      writes.push(line);
      if (line.startsWith('QUIT')) return;
      const responses = [
        '250-mail.privateemail.com\r\n250-AUTH LOGIN PLAIN\r\n250 SIZE 50000000\r\n',
        '334 VXNlcm5hbWU6\r\n',
        '334 UGFzc3dvcmQ6\r\n',
        deny ? '535 Authentication failed\r\n' : '235 Authentication successful\r\n',
        '250 Sender OK\r\n',
        '250 Recipient OK\r\n',
        '354 Send data\r\n',
        '250 Message queued\r\n',
      ];
      if (drop && state === 7) {
        c.close();
        return;
      }
      emit(responses[state++]);
    },
  });
  return {
    connect(address, options) {
      assert.equal(address.hostname, 'mail.privateemail.com');
      assert.equal(address.port, 465);
      assert.equal(options.secureTransport, 'on');
      return {
        opened: Promise.resolve(),
        closed: Promise.resolve(),
        readable,
        writable,
        close: async () => {
          closed = true;
        },
      };
    },
    writes,
    get closed() {
      return closed;
    },
  };
}

const good = server();
const id = await sendSmtp(good.connect, 'dummy-app-password', {
  ...homeSample,
  scope: homeSample.msg,
  page_url: homeSample._url,
});
assert.match(id, /^[a-f0-9-]{36}$/);
assert.equal(good.writes.length, 9);
assert.ok(good.closed);
const mail = good.writes[7];
assert.match(mail, /From: SOEX Website <info@soexeng\.com>/);
assert.match(mail, /To: info@soexeng\.com/);
assert.match(mail, /Reply-To: buyer@example\.com/);
assert.ok(mail.endsWith('\r\n.\r\n'));
const body = mail.split('\r\n\r\n')[1].replace(/\r\n\.\r\n$/, '').replace(/\s/g, '');
const decodedBody = Buffer.from(body, 'base64').toString('utf8');
assert.ok(decodedBody.includes(homeSample.name));
assert.ok(decodedBody.includes(homeSample.company));

for (const opts of [{ deny: true }, { drop: true }]) {
  const bad = server(opts);
  await assert.rejects(sendSmtp(bad.connect, 'dummy-app-password', { ...homeSample, scope: homeSample.msg }));
  assert.ok(bad.closed);
}

const make = (data = homeSample, origin = 'https://soexeng.com', extra = {}) =>
  new Request('https://soexeng.com/api/rfq', {
    method: 'POST',
    headers: {
      Origin: origin,
      'Content-Type': 'application/json',
      'CF-Connecting-IP': crypto.randomUUID(),
      ...extra,
    },
    body: JSON.stringify(data),
  });

const env = { MAIL_APP_PASSWORD: 'dummy-app-password' };
let deliveries = 0;
let lastDelivered = null;
const deliver = async (pass, data) => {
  deliveries++;
  lastDelivered = data;
  assert.equal(pass, env.MAIL_APP_PASSWORD);
  return 'accepted-reference';
};

assert.equal((await handleRfq(make(), {}, deliver)).status, 503);
assert.equal(deliveries, 0);
assert.equal((await handleRfq(make(homeSample, 'https://evil.example'), env, deliver)).status, 403);
assert.equal((await handleRfq(make({ ...homeSample, email: 'buyer@example.com\r\nBcc: other@example.com' }), env, deliver)).status, 400);
assert.equal((await handleRfq(make({ ...homeSample, _honey: 'bot' }), env, deliver)).status, 400);
assert.equal((await handleRfq(make({ ...homeSample, msg: 'x'.repeat(10001) }), env, deliver)).status, 400);
assert.equal((await handleRfq(make(homeSample, 'https://soexeng.com', { 'Content-Length': '70000' }), env, deliver)).status, 413);
assert.equal((await handleRfq(make(homeSample), env, async () => { throw new Error('smtp_fail'); })).status, 502);

// Homepage payload (uses msg)
const okHome = await handleRfq(make(homeSample), env, deliver);
assert.equal(okHome.status, 200);
assert.equal((await okHome.json()).reference, 'accepted-reference');
assert.equal(lastDelivered.scope, homeSample.msg);
assert.equal(lastDelivered.language, 'zh');

// Fire-protection subpage payload (uses scope + project_location)
const okFire = await handleRfq(make(fireSample), env, deliver);
assert.equal(okFire.status, 200);
assert.equal(lastDelivered.project_location, 'Tashkent, Uzbekistan');
assert.equal(lastDelivered.language, 'en');

// Per-IP rate limit (5/min allowed, 6th returns 429)
for (let i = 0; i < 6; i++) {
  const req = make(homeSample, 'https://soexeng.com', { 'CF-Connecting-IP': 'fixed-rate-test' });
  const r = await handleRfq(req, env, deliver);
  assert.equal(r.status, i < 5 ? 200 : 429);
}

console.log('SOEX SMTP TLS session, validation, header injection, homepage & fire-protection payloads, throttling and acceptance tests passed.');
