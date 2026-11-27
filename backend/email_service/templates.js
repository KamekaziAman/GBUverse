/**
 * Responsive HTML and plain-text email templates for GBUverse OTP authentication.
 * Follows GBUverse design tokens (#ee6963 coral, #0f172a slate, #f8fafc surface).
 */

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderOtpEmail({
  purpose = 'registration',
  otpCode,
  rollNumber = '',
  appName = 'GBUverse',
  expiresMinutes = 5,
}) {
  const safeAppName = escapeHtml(appName || 'GBUverse');
  const safeOtp = escapeHtml(otpCode);
  const safeRoll = escapeHtml(rollNumber);
  const safeMinutes = Number(expiresMinutes) || 5;

  const isPasswordReset = purpose === 'password_reset';
  const subject = isPasswordReset
    ? `${safeAppName} Password Reset Verification Code`
    : `${safeAppName} Email Verification Code`;

  const heading = isPasswordReset ? 'Reset Your Password' : 'Verify Your University Email';
  const introText = isPasswordReset
    ? 'We received a request to reset the password for your Gautam Buddha University GBUverse account. Enter the verification code below to proceed:'
    : 'Welcome to GBUverse — Gautam Buddha University’s exclusive digital campus. Enter the verification code below to verify your university identity:';

  const identityLine = safeRoll
    ? `<p style="margin:0 0 12px 0;color:#475569;font-size:13px;">University ID / Roll No: <strong style="color:#0f172a;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;">${safeRoll}</strong></p>`
    : '';

  const textLines = [
    `${appName} — Gautam Buddha University Digital Campus`,
    '',
    isPasswordReset
      ? 'We received a request to reset your GBUverse password.'
      : 'Welcome to GBUverse! Please verify your official university email address.',
    rollNumber ? `University ID / Roll No: ${rollNumber}` : null,
    '',
    `Your 6-digit verification code is: ${otpCode}`,
    '',
    `This code expires in ${safeMinutes} minutes and can only be used once.`,
    '',
    'SECURITY NOTICE:',
    '- Never share this code with anyone. GBUverse staff or moderators will never ask for your OTP.',
    '- If you did not request this code, you can safely ignore this email and your account will remain secure.',
    '',
    'Gautam Buddha University • Greater Noida, UP, India',
  ].filter((line) => line !== null);

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f8fafc;font-family:'Plus Jakarta Sans','Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1e293b;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f8fafc;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:20px;overflow:hidden;">
          <tr>
            <td style="background-color:#0f172a;padding:28px 24px;text-align:center;">
              <div style="display:inline-block;width:44px;height:44px;line-height:44px;border-radius:12px;background-color:#ee6963;color:#ffffff;font-weight:800;font-size:20px;margin-bottom:10px;">G</div>
              <h1 style="margin:0;color:#ffffff;font-size:20px;font-weight:800;letter-spacing:-0.02em;">${safeAppName}</h1>
              <p style="margin:4px 0 0 0;color:#cbd5e1;font-size:12px;font-weight:500;">Gautam Buddha University Digital Campus</p>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 24px 20px 24px;">
              <h2 style="margin:0 0 10px 0;color:#0f172a;font-size:18px;font-weight:700;">${heading}</h2>
              <p style="margin:0 0 18px 0;color:#475569;font-size:14px;line-height:1.6;">${introText}</p>
              ${identityLine}
              <div style="background-color:#fff5f5;border:1px solid #fdd5d3;border-radius:14px;padding:22px 16px;text-align:center;margin:16px 0 20px 0;">
                <p style="margin:0 0 8px 0;color:#963732;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;">One-Time Verification Code</p>
                <div style="font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:34px;font-weight:800;letter-spacing:8px;color:#0f172a;padding:6px 0;">${safeOtp}</div>
                <p style="margin:8px 0 0 0;color:#db4d46;font-size:12px;font-weight:600;">Expires in ${safeMinutes} minutes • Single use only</p>
              </div>
              <div style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:14px 16px;">
                <p style="margin:0 0 4px 0;color:#0f172a;font-size:12px;font-weight:700;">Security Notice</p>
                <p style="margin:0;color:#64748b;font-size:12px;line-height:1.5;">
                  Never share this code with anyone. GBUverse administrators and faculty will never ask you for your OTP. If you did not request this email, you can safely ignore it.
                </p>
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 24px 24px 24px;border-top:1px solid #f1f5f9;text-align:center;">
              <p style="margin:0;color:#94a3b8;font-size:11px;line-height:1.5;">
                &copy; 2026 ${safeAppName} • Gautam Buddha University, Greater Noida, UP, India
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return {
    subject,
    html,
    text: textLines.join('\n'),
  };
}

