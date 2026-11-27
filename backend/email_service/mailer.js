import nodemailer from 'nodemailer';
import { renderOtpEmail } from './templates.js';

/**
 * Validates required Brevo SMTP configuration without exposing secrets.
 */
export function getSmtpConfig(env = process.env) {
  const host = (env.SMTP_HOST || 'smtp-relay.brevo.com').trim();
  const port = Number.parseInt(env.SMTP_PORT || '587', 10) || 587;
  const user = (env.SMTP_USER || '').trim();
  const pass = (env.SMTP_PASS || '').trim();
  const fromEmail = (env.EMAIL_FROM || '').trim();
  const fromName = (env.EMAIL_FROM_NAME || 'GBUverse').trim();

  return { host, port, user, pass, fromEmail, fromName };
}

/**
 * Creates a Nodemailer transporter configured for Brevo STARTTLS (port 587).
 */
export function createBrevoTransporter(config = getSmtpConfig()) {
  if (!config.user || !config.pass || !config.fromEmail) {
    const err = new Error('Brevo SMTP credentials or EMAIL_FROM are not configured.');
    err.code = 'SMTP_NOT_CONFIGURED';
    throw err;
  }

  return nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.port === 465, // false for STARTTLS on 587
    requireTLS: true,
    auth: {
      user: config.user,
      pass: config.pass,
    },
    tls: {
      minVersion: 'TLSv1.2',
      rejectUnauthorized: true,
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
}

function classifySmtpError(err) {
  const code = String(err?.code || '');
  const responseCode = Number(err?.responseCode || 0);
  const msg = String(err?.message || '').toLowerCase();

  if (code === 'SMTP_NOT_CONFIGURED') return 'SMTP_NOT_CONFIGURED';
  if (
    responseCode === 550 ||
    responseCode === 452 ||
    msg.includes('quota') ||
    msg.includes('daily limit') ||
    msg.includes('too many')
  ) {
    return 'SMTP_QUOTA_EXCEEDED';
  }
  if (responseCode === 525 || msg.includes('unauthorized ip')) {
    return 'SMTP_UNAUTHORIZED_IP';
  }
  if (code === 'EAUTH' || responseCode === 535) {
    return 'SMTP_AUTH_FAILED';
  }
  if (code === 'ETIMEDOUT' || code === 'ECONNECTION' || code === 'ESOCKET') {
    return 'SMTP_CONNECTION_ERROR';
  }
  return 'SMTP_DELIVERY_FAILED';
}

const SMTP_ERROR_MESSAGES = {
  SMTP_NOT_CONFIGURED: 'Brevo SMTP is not configured in environment variables.',
  SMTP_QUOTA_EXCEEDED: 'Brevo daily email sending limit reached.',
  SMTP_UNAUTHORIZED_IP:
    'Brevo SMTP rejected this IP address (525 Unauthorized IP). Authorize your IP or disable IP restriction in Brevo Security -> Authorized IPs.',
  SMTP_AUTH_FAILED:
    'Brevo SMTP authentication failed. Verify SMTP_USER and SMTP_PASS in backend/.env.',
  SMTP_CONNECTION_ERROR: 'Unable to connect to Brevo SMTP server over STARTTLS.',
};

/**
 * Sends an OTP email via Brevo SMTP using Nodemailer.
 * Never logs or returns the OTP code or SMTP credentials.
 */
export async function sendOtpEmail({
  toEmail,
  otpCode,
  purpose = 'registration',
  rollNumber = '',
  expiresMinutes = 5,
  transporter = null,
  env = process.env,
}) {
  const config = getSmtpConfig(env);
  if (!toEmail || !otpCode) {
    return { ok: false, code: 'INVALID_PAYLOAD', error: 'Recipient email and OTP code are required.' };
  }

  let activeTransport = transporter;
  try {
    if (!activeTransport) {
      activeTransport = createBrevoTransporter(config);
    }
    const { subject, html, text } = renderOtpEmail({
      purpose,
      otpCode,
      rollNumber,
      appName: config.fromName,
      expiresMinutes,
    });

    const fromAddress = config.fromName
      ? `"${config.fromName.replace(/"/g, '')}" <${config.fromEmail}>`
      : config.fromEmail;

    const info = await activeTransport.sendMail({
      from: fromAddress,
      to: toEmail,
      subject,
      text,
      html,
    });

    return {
      ok: true,
      messageId: info?.messageId || '',
      accepted: Array.isArray(info?.accepted) ? info.accepted.length : 1,
    };
  } catch (err) {
    const errorCode = classifySmtpError(err);
    return {
      ok: false,
      code: errorCode,
      error:
        SMTP_ERROR_MESSAGES[errorCode] ||
        'Unable to deliver verification email via Brevo SMTP.',
    };
  }
}

