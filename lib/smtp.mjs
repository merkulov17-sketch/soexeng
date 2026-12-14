const encoder = new TextEncoder();

function base64(text) {
  const bytes = encoder.encode(text);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export function buildMessage(data, now = new Date(), id = crypto.randomUUID()) {
  const lines = [
    'SOEX ENGINEERING CO., LIMITED — Website RFQ',
    '',
    `Reference: ${id}`,
    `Language: ${data.language}`,
    `Package: ${data.package || 'General enquiry'}`,
    '',
    `Name: ${data.name}`,
    `Company: ${data.company}`,
    `Reply email: ${data.email}`,
  ];
  if (data.phone) lines.push(`Phone: ${data.phone}`);
  if (data.project_location) lines.push(`Project location: ${data.project_location}`);
  if (data.page_url) lines.push(`Page: ${data.page_url}`);
  lines.push('', 'Scope / specification:', data.scope);

  const body = lines.join('\r\n');
  const encodedBody = base64(body).match(/.{1,76}/g).join('\r\n');
  return [
    'From: SOEX Website <info@soexeng.com>',
    'To: info@soexeng.com',
    `Reply-To: ${data.email}`,
    `Date: ${now.toUTCString()}`,
    `Message-ID: <${id}@soexeng.com>`,
    `Subject: SOEX website RFQ (${data.language}) - ${id}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    encodedBody,
    '',
  ].join('\r\n');
}

export async function sendSmtp(connect, password, data) {
  const socket = connect({ hostname: 'mail.privateemail.com', port: 465 }, { secureTransport: 'on' });
  socket.closed.catch(() => {});
  const reader = socket.readable.getReader();
  const writer = socket.writable.getWriter();
  const decoder = new TextDecoder();
  let buffer = '';
  let timer;

  async function reply(stage, allowed) {
    let code;
    let length = 0;
    for (;;) {
      const end = buffer.indexOf('\r\n');
      if (end < 0) {
        const result = await reader.read();
        if (result.done) throw new Error(`smtp_${stage}_closed`);
        buffer += decoder.decode(result.value, { stream: true });
        if (buffer.length > 65536) throw new Error('smtp_reply_too_large');
        continue;
      }
      const line = buffer.slice(0, end);
      buffer = buffer.slice(end + 2);
      length += line.length;
      if (length > 65536 || !/^\d{3}[ -]/.test(line)) throw new Error('smtp_invalid_reply');
      const current = Number(line.slice(0, 3));
      if (code !== undefined && current !== code) throw new Error('smtp_invalid_multiline');
      code = current;
      if (line[3] === ' ') {
        if (!allowed.includes(code)) throw new Error(`smtp_${stage}_${code}`);
        return;
      }
    }
  }

  async function command(text, stage, allowed) {
    await writer.write(encoder.encode(text + '\r\n'));
    await reply(stage, allowed);
  }

  const id = crypto.randomUUID();
  const exchange = async () => {
    await socket.opened;
    await reply('greeting', [220]);
    await command('EHLO soexeng.com', 'ehlo', [250]);
    await command('AUTH LOGIN', 'auth_start', [334]);
    await command(base64('info@soexeng.com'), 'auth_user', [334]);
    await command(base64(password), 'auth_password', [235]);
    await command('MAIL FROM:<info@soexeng.com>', 'sender', [250]);
    await command('RCPT TO:<info@soexeng.com>', 'recipient', [250, 251]);
    await command('DATA', 'data_start', [354]);
    await writer.write(encoder.encode(buildMessage(data, new Date(), id) + '.\r\n'));
    await reply('acceptance', [250]);
    // A positive final DATA response confirms SMTP acceptance. QUIT is best effort.
    writer.write(encoder.encode('QUIT\r\n')).catch(() => {});
    return id;
  };

  try {
    return await Promise.race([
      exchange(),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('smtp_timeout')), 20000);
      }),
    ]);
  } finally {
    clearTimeout(timer);
    try {
      await socket.close();
    } catch {
      /* connection already closed */
    }
  }
}
