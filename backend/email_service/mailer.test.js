import test from 'node:test';
import assert from 'node:assert/strict';
import { renderOtpEmail } from './templates.js';
import { createBrevoTransporter, getSmtpConfig, sendOtpEmail } from './mailer.js';

test('getSmtpConfig defaults to Brevo STARTTLS port 587', () => {
  const cfg = getSmtpConfig({});
  assert.equal(cfg.host, 'smtp-relay.brevo.com');
  assert.equal(cfg.port, 587);
  assert.equal(cfg.fromName, 'GBUverse');
});

test('createBrevoTransporter fails cleanly when credentials are missing', () => {
  assert.throws(
    () => createBrevoTransporter({ host: 'smtp-relay.brevo.com', port: 587, user: '', pass: '', fromEmail: '' }),
    (err) => err.code === 'SMTP_NOT_CONFIGURED'
  );
});

test('createBrevoTransporter configures STARTTLS (secure=false, requireTLS=true on 587)', () => {
  const transport = createBrevoTransporter({
    host: 'smtp-relay.brevo.com',
    port: 587,
    user: 'brevo-user',
    pass: 'brevo-pass',
    fromEmail: 'no-reply@gbuverse.edu.in',
    fromName: 'GBUverse',
  });
  assert.equal(transport.options.host, 'smtp-relay.brevo.com');
  assert.equal(transport.options.port, 587);
  assert.equal(transport.options.secure, false);
  assert.equal(transport.options.requireTLS, true);
  assert.equal(transport.options.tls.minVersion, 'TLSv1.2');
});

test('renderOtpEmail renders registration and password_reset templates with branding, 5-min expiry, and HTML escaping', () => {
  const reg = renderOtpEmail({
    purpose: 'registration',
    otpCode: '482913',
    rollNumber: '<script>235UCD010</script>',
    expiresMinutes: 5,
  });
  assert.match(reg.subject, /Email Verification/);
  assert.match(reg.html, /#ee6963/);
  assert.match(reg.html, /482913/);
  assert.match(reg.html, /5 minutes/);
  assert.match(reg.html, /Security Notice/);
  assert.ok(!reg.html.includes('<script>'));
  assert.match(reg.text, /482913/);
  assert.match(reg.text, /5 minutes/);

  const reset = renderOtpEmail({
    purpose: 'password_reset',
    otpCode: '910283',
    expiresMinutes: 5,
  });
  assert.match(reset.subject, /Password Reset/);
  assert.match(reset.html, /Reset Your Password/);
  assert.match(reset.html, /910283/);
  assert.match(reset.text, /reset your GBUverse password/i);
});

test('sendOtpEmail sends through injected transporter without leaking secrets or OTP in result', async () => {
  let captured = null;
  const mockTransport = {
    async sendMail(mail) {
      captured = mail;
      return { messageId: '<msg-123@brevo>', accepted: [mail.to] };
    },
  };

  const res = await sendOtpEmail({
    toEmail: '235ucd010@gbu.ac.in',
    otpCode: '654321',
    purpose: 'registration',
    rollNumber: '235UCD010',
    transporter: mockTransport,
    env: {
      SMTP_HOST: 'smtp-relay.brevo.com',
      SMTP_PORT: '587',
      SMTP_USER: 'user@brevo.com',
      SMTP_PASS: 'super-secret-smtp-pass',
      EMAIL_FROM: 'verify@gbuverse.edu.in',
      EMAIL_FROM_NAME: 'GBUverse',
    },
  });

  assert.equal(res.ok, true);
  assert.equal(res.messageId, '<msg-123@brevo>');
  assert.equal(captured.to, '235ucd010@gbu.ac.in');
  assert.match(captured.from, /GBUverse/);
  assert.match(captured.html, /654321/);
  assert.ok(!JSON.stringify(res).includes('654321'));
  assert.ok(!JSON.stringify(res).includes('super-secret-smtp-pass'));
});

test('sendOtpEmail classifies Brevo daily quota errors cleanly', async () => {
  const quotaTransport = {
    async sendMail() {
      const err = new Error('550 5.7.0 Daily sending quota exceeded');
      err.responseCode = 550;
      throw err;
    },
  };

  const res = await sendOtpEmail({
    toEmail: '235ucd010@gbu.ac.in',
    otpCode: '111222',
    transporter: quotaTransport,
    env: {
      SMTP_USER: 'user',
      SMTP_PASS: 'pass',
      EMAIL_FROM: 'verify@gbuverse.edu.in',
    },
  });

  assert.equal(res.ok, false);
  assert.equal(res.code, 'SMTP_QUOTA_EXCEEDED');
  assert.ok(!JSON.stringify(res).includes('111222'));
  assert.ok(!JSON.stringify(res).includes('pass'));
});

test('sendOtpEmail classifies Brevo 525 unauthorized IP errors clearly without leaking secrets', async () => {
  const ipTransport = {
    async sendMail() {
      const err = new Error('Invalid login: 525 5.7.1 Unauthorized IP address');
      err.code = 'EAUTH';
      err.responseCode = 525;
      throw err;
    },
  };

  const res = await sendOtpEmail({
    toEmail: '235ucd010@gbu.ac.in',
    otpCode: '333444',
    transporter: ipTransport,
    env: {
      SMTP_USER: 'user@smtp-brevo.com',
      SMTP_PASS: 'secret-smtp-key',
      EMAIL_FROM: 'verify@gbuverse.edu.in',
    },
  });

  assert.equal(res.ok, false);
  assert.equal(res.code, 'SMTP_UNAUTHORIZED_IP');
  assert.match(res.error, /525 Unauthorized IP/);
  assert.ok(!JSON.stringify(res).includes('333444'));
  assert.ok(!JSON.stringify(res).includes('secret-smtp-key'));
});

