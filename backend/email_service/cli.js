import { sendOtpEmail } from './mailer.js';

async function readStdin() {
  const chunks = [];
  for await (const chunk of process.stdin) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

async function main() {
  try {
    const raw = await readStdin();
    const payload = JSON.parse(raw || '{}');
    const result = await sendOtpEmail({
      toEmail: payload.toEmail,
      otpCode: payload.otpCode,
      purpose: payload.purpose || 'registration',
      rollNumber: payload.rollNumber || '',
      expiresMinutes: payload.expiresMinutes || 5,
    });
    process.stdout.write(JSON.stringify(result));
    process.exit(result.ok ? 0 : 1);
  } catch {
    process.stdout.write(
      JSON.stringify({ ok: false, code: 'CLI_ERROR', error: 'Invalid email payload.' })
    );
    process.exit(1);
  }
}

main();

