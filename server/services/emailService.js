const net = require('net');
const tls = require('tls');
const { getAll, runInsert, getSetting } = require('../database');

/**
 * Lightweight SMTP dispatcher when SMTP_* env vars are configured.
 * Otherwise persists email alerts securely into `email_alerts` audit table.
 * Never logs or returns SMTP credentials.
 */
function sendSmtpEmail({ host, port, user, pass, from, to, subject, body }) {
  return new Promise((resolve, reject) => {
    const useTls = Number(port) === 465;
    const client = useTls
      ? tls.connect({ host, port: Number(port) }, onConnect)
      : net.connect({ host, port: Number(port) || 587 }, onConnect);

    let buffer = '';
    const steps = [
      `EHLO forensicvault.local`,
      ...(user && pass ? [`AUTH LOGIN`, Buffer.from(user).toString('base64'), Buffer.from(pass).toString('base64')] : []),
      `MAIL FROM:<${from}>`,
      `RCPT TO:<${to}>`,
      `DATA`,
      `From: Forensic Vault <${from}>\r\nTo: <${to}>\r\nSubject: ${subject}\r\nContent-Type: text/plain; charset=utf-8\r\n\r\n${body}\r\n.`,
      `QUIT`,
    ];
    let stepIdx = -1;

    function onConnect() {
      client.setEncoding('utf8');
    }

    client.on('data', (chunk) => {
      buffer += chunk;
      if (!buffer.endsWith('\n')) return;
      const code = parseInt(buffer.slice(0, 3), 10);
      buffer = '';
      if (code >= 400) {
        client.destroy();
        return reject(new Error(`SMTP error code ${code}`));
      }
      stepIdx += 1;
      if (stepIdx < steps.length) {
        client.write(steps[stepIdx] + '\r\n');
      } else {
        client.end();
        resolve(true);
      }
    });

    client.on('error', reject);
    client.setTimeout(8000, () => {
      client.destroy();
      reject(new Error('SMTP timeout'));
    });
  });
}

async function dispatchEmailAlert({ eventType, subject, body, recipientEmails = null }) {
  try {
    const enabled = getSetting('email_alerts_enabled', 'true') === 'true';
    if (!enabled) return [];

    let recipients = [];
    if (Array.isArray(recipientEmails) && recipientEmails.length > 0) {
      recipients = recipientEmails.map(e => ({ email: e, full_name: e }));
    } else {
      recipients = getAll("SELECT email, full_name FROM users WHERE is_active = 1 AND role IN ('admin', 'investigator') AND email IS NOT NULL");
    }

    const smtpHost = process.env.SMTP_HOST;
    const smtpPort = process.env.SMTP_PORT || '587';
    const smtpUser = process.env.SMTP_USER;
    const smtpPass = process.env.SMTP_PASS;
    const smtpFrom = process.env.SMTP_FROM || 'alerts@forensicvault.local';

    const dispatched = [];
    for (const r of recipients) {
      let status = 'logged';
      if (smtpHost) {
        try {
          await sendSmtpEmail({
            host: smtpHost,
            port: smtpPort,
            user: smtpUser,
            pass: smtpPass,
            from: smtpFrom,
            to: r.email,
            subject,
            body,
          });
          status = 'sent';
        } catch {
          status = 'logged';
        }
      }

      const res = runInsert(
        `INSERT INTO email_alerts (recipient_email, recipient_name, event_type, subject, body, status) VALUES (?,?,?,?,?,?)`,
        [r.email, r.full_name || null, eventType, subject, body, status]
      );
      dispatched.push({ id: res.lastInsertRowid, recipient_email: r.email, status });
    }
    return dispatched;
  } catch (err) {
    console.error('Email alert dispatch warning:', err.message);
    return [];
  }
}

module.exports = { dispatchEmailAlert };
