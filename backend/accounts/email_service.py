"""
Centralized email service bridging Django accounts views to the Brevo SMTP + Nodemailer service.
Protects Brevo's daily free quota, prevents OTP/credential logging, and supports Django test outbox.
"""
import json
import logging
import os
import shutil
import subprocess
from dataclasses import dataclass
from pathlib import Path

from django.conf import settings
from django.core.mail import send_mail

logger = logging.getLogger(__name__)

EMAIL_SERVICE_DIR = Path(settings.BASE_DIR) / 'email_service'
EMAIL_CLI_PATH = EMAIL_SERVICE_DIR / 'cli.js'


@dataclass
class EmailSendResult:
    ok: bool
    code: str = ''
    error: str = ''
    message_id: str = ''


def is_brevo_configured():
    return bool(
        getattr(settings, 'SMTP_USER', '').strip()
        and getattr(settings, 'SMTP_PASS', '').strip()
        and getattr(settings, 'EMAIL_FROM', '').strip()
    )


def send_otp_via_brevo(*, to_email, otp_code, purpose='registration', roll_number='', expires_minutes=5):
    """
    Dispatches an OTP email via the centralized Nodemailer + Brevo STARTTLS service.
    In Django's test runner (`locmem.EmailBackend`), records the rendered message in `mail.outbox`
    while still allowing dedicated tests to patch `subprocess.run` and verify Nodemailer invocation.
    Never logs OTPs or SMTP credentials.
    """
    from .models import DailyEmailQuota

    daily_limit = getattr(settings, 'BREVO_DAILY_EMAIL_LIMIT', 280)
    if not DailyEmailQuota.has_remaining_quota(limit=daily_limit):
        logger.warning("Brevo daily email quota guard triggered (limit=%s).", daily_limit)
        return EmailSendResult(
            ok=False,
            code='DAILY_QUOTA_EXCEEDED',
            error='Daily email verification quota reached. Please try again tomorrow.',
        )

    email_backend = getattr(settings, 'EMAIL_BACKEND', '')
    if email_backend == 'django.core.mail.backends.locmem.EmailBackend':
        subject = (
            "GBUverse Password Reset Verification Code"
            if purpose == 'password_reset'
            else "GBUverse Email Verification Code"
        )
        body = (
            f"Your GBUverse verification code is: {otp_code}\n"
            f"Valid for {expires_minutes} minutes. Single use only.\n"
            f"Roll No: {roll_number}"
        )
        send_mail(
            subject=subject,
            message=body,
            from_email=getattr(settings, 'EMAIL_FROM', '') or 'noreply@gbuverse.edu.in',
            recipient_list=[to_email],
            fail_silently=False,
        )
        DailyEmailQuota.increment_today()
        return EmailSendResult(ok=True, message_id='locmem-test')

    if not is_brevo_configured():
        logger.error("Brevo SMTP is not configured (missing SMTP_USER, SMTP_PASS, or EMAIL_FROM).")
        return EmailSendResult(
            ok=False,
            code='SMTP_NOT_CONFIGURED',
            error='Email verification service is not configured on the server.',
        )

    node_bin = shutil.which('node')
    if not node_bin or not EMAIL_CLI_PATH.is_file():
        logger.error("Node.js runtime or email_service/cli.js is unavailable.")
        return EmailSendResult(
            ok=False,
            code='EMAIL_RUNTIME_UNAVAILABLE',
            error='Email delivery runtime is unavailable.',
        )

    payload = json.dumps({
        'toEmail': to_email,
        'otpCode': otp_code,
        'purpose': purpose,
        'rollNumber': roll_number,
        'expiresMinutes': expires_minutes,
    })

    child_env = os.environ.copy()
    child_env.update({
        'SMTP_HOST': str(getattr(settings, 'SMTP_HOST', 'smtp-relay.brevo.com')),
        'SMTP_PORT': str(getattr(settings, 'SMTP_PORT', 587)),
        'SMTP_USER': str(getattr(settings, 'SMTP_USER', '')),
        'SMTP_PASS': str(getattr(settings, 'SMTP_PASS', '')),
        'EMAIL_FROM': str(getattr(settings, 'EMAIL_FROM', '')),
        'EMAIL_FROM_NAME': str(getattr(settings, 'EMAIL_FROM_NAME', 'GBUverse')),
    })

    try:
        proc = subprocess.run(
            [node_bin, str(EMAIL_CLI_PATH)],
            input=payload,
            text=True,
            capture_output=True,
            env=child_env,
            cwd=str(EMAIL_SERVICE_DIR),
            timeout=20,
            check=False,
        )
    except subprocess.TimeoutExpired:
        logger.error("Nodemailer Brevo SMTP process timed out.")
        return EmailSendResult(
            ok=False,
            code='SMTP_TIMEOUT',
            error='Email delivery timed out. Please try again shortly.',
        )
    except Exception:
        logger.error("Unexpected failure invoking Nodemailer email service.")
        return EmailSendResult(
            ok=False,
            code='SMTP_DELIVERY_FAILED',
            error='Unable to deliver verification email.',
        )

    try:
        data = json.loads((proc.stdout or '').strip() or '{}')
    except json.JSONDecodeError:
        data = {}

    if proc.returncode == 0 and data.get('ok'):
        DailyEmailQuota.increment_today()
        return EmailSendResult(ok=True, message_id=data.get('messageId', ''))

    err_code = data.get('code') or 'SMTP_DELIVERY_FAILED'
    err_msg = data.get('error') or 'Unable to deliver verification email via Brevo SMTP.'
    logger.warning("Brevo SMTP delivery failed (code=%s).", err_code)
    return EmailSendResult(ok=False, code=err_code, error=err_msg)

