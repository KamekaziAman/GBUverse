from django.db import models
from django.db.models import F
from django.contrib.auth.models import AbstractUser
from django.core.exceptions import ValidationError
from django.conf import settings
from django.utils import timezone
import hashlib
import hmac
import secrets
import uuid


def is_allowed_university_domain(domain):
    """Return True when domain matches a configured official university domain."""
    if not domain:
        return False
    domain = domain.strip().lower()
    allowed = getattr(settings, 'ALLOWED_UNIVERSITY_DOMAINS', ['gbu.ac.in', 'student.gbu.ac.in', 'faculty.gbu.ac.in'])
    return any(domain == d or domain.endswith(f'.{d}') for d in allowed)


def validate_gbu_university_email(email):
    """
    Validates that the email belongs to an allowed official Gautam Buddha University domain.
    """
    if not email:
        raise ValidationError("University email is required.")

    email = email.strip().lower()
    domain = email.split('@')[-1] if '@' in email else ''

    if not is_allowed_university_domain(domain):
        raise ValidationError("Only official university emails ending with @gbu.ac.in are permitted.")

    return email


def extract_roll_number_from_email(email):
    """
    Extracts ONLY the roll number from the university email.
    Does NOT infer department, course, year, or batch.
    Example: 235UCD010@gbu.ac.in -> 235UCD010
    """
    if not email or '@' not in email:
        return ''
    return email.split('@')[0].strip().upper()


class User(AbstractUser):
    ROLE_CHOICES = [
        ('student', 'Student'),
        ('faculty', 'Faculty'),
        ('staff', 'University Staff'),
        ('club_admin', 'Club Administrator'),
        ('moderator', 'Community Moderator'),
        ('admin', 'University Administrator'),
    ]

    email = models.EmailField(unique=True)
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default='student')
    roll_number = models.CharField(max_length=50, blank=True, null=True, unique=True)
    is_email_verified = models.BooleanField(default=False)
    token_version = models.PositiveIntegerField(default=1)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = ['username']

    def __str__(self):
        return f"{self.roll_number or self.username} ({self.email}) - {self.role}"

    @property
    def is_official_faculty(self):
        return self.role in ['faculty', 'admin']


class EmailVerification(models.Model):
    PURPOSE_REGISTRATION = 'registration'
    PURPOSE_PASSWORD_RESET = 'password_reset'
    PURPOSE_CHOICES = [
        (PURPOSE_REGISTRATION, 'Registration'),
        (PURPOSE_PASSWORD_RESET, 'Password Reset'),
    ]

    OTP_EXPIRY_MINUTES = 5
    RESEND_COOLDOWN_SECONDS = 60
    MAX_VERIFY_ATTEMPTS = 5

    email = models.EmailField(db_index=True)
    roll_number = models.CharField(max_length=50)
    purpose = models.CharField(max_length=20, choices=PURPOSE_CHOICES, default=PURPOSE_REGISTRATION, db_index=True)
    otp_hash = models.CharField(max_length=64, default='')
    verification_token_hash = models.CharField(max_length=64, blank=True, default='', db_index=True)
    is_verified = models.BooleanField(default=False)
    is_used = models.BooleanField(default=False)
    attempts = models.PositiveSmallIntegerField(default=0)
    last_sent_at = models.DateTimeField(default=timezone.now)
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"OTP ({self.purpose}) for {self.email} - Verified: {self.is_verified}"

    def is_expired(self):
        return timezone.now() > self.expires_at

    @staticmethod
    def _hmac_digest(payload):
        secret = getattr(settings, 'OTP_SECRET', '') or settings.SECRET_KEY
        return hmac.new(
            secret.encode('utf-8'),
            payload.encode('utf-8'),
            hashlib.sha256,
        ).hexdigest()

    @classmethod
    def hash_otp(cls, purpose, email, otp_code):
        normalized_email = (email or '').strip().lower()
        return cls._hmac_digest(f"otp:{purpose}:{normalized_email}:{otp_code}")

    @classmethod
    def hash_token(cls, raw_token):
        return cls._hmac_digest(f"token:{raw_token}")

    def verify_otp(self, raw_otp):
        if not self.otp_hash or not raw_otp:
            return False
        expected = self.hash_otp(self.purpose, self.email, raw_otp.strip())
        return hmac.compare_digest(self.otp_hash, expected)

    @classmethod
    def generate_otp_for_email(cls, email, purpose=PURPOSE_REGISTRATION):
        normalized_email = email.strip().lower()
        roll_no = extract_roll_number_from_email(normalized_email)
        raw_code = f"{secrets.randbelow(900000) + 100000}"
        otp_hash = cls.hash_otp(purpose, normalized_email, raw_code)
        now = timezone.now()
        expires_at = now + timezone.timedelta(minutes=cls.OTP_EXPIRY_MINUTES)

        # Invalidate older unused/pending OTPs for this email & purpose
        cls.objects.filter(email__iexact=normalized_email, purpose=purpose, is_used=False).delete()

        record = cls.objects.create(
            email=normalized_email,
            roll_number=roll_no,
            purpose=purpose,
            otp_hash=otp_hash,
            verification_token_hash='',
            is_verified=False,
            is_used=False,
            last_sent_at=now,
            expires_at=expires_at,
        )
        return record, raw_code

    def issue_verification_token(self):
        raw_token = f"{uuid.uuid4().hex}{secrets.token_hex(16)}"
        self.verification_token_hash = self.hash_token(raw_token)
        self.otp_hash = ''  # Single-use OTP invalidated immediately upon verification
        self.is_verified = True
        self.expires_at = timezone.now() + timezone.timedelta(minutes=10)
        self.save(update_fields=['verification_token_hash', 'otp_hash', 'is_verified', 'expires_at'])
        return raw_token


class DailyEmailQuota(models.Model):
    date = models.DateField(unique=True)
    sent_count = models.PositiveIntegerField(default=0)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-date']

    @classmethod
    def get_today_count(cls):
        today = timezone.localdate()
        obj = cls.objects.filter(date=today).first()
        return obj.sent_count if obj else 0

    @classmethod
    def has_remaining_quota(cls, limit=280):
        return cls.get_today_count() < limit

    @classmethod
    def increment_today(cls):
        today = timezone.localdate()
        obj, created = cls.objects.get_or_create(date=today, defaults={'sent_count': 1})
        if not created:
            cls.objects.filter(pk=obj.pk).update(sent_count=F('sent_count') + 1)
