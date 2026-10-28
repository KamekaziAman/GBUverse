from django.db import models
from django.contrib.auth.models import AbstractUser
from django.core.exceptions import ValidationError
from django.conf import settings
from django.utils import timezone
import random
import uuid

def validate_gbu_university_email(email):
    """
    Validates that the email belongs to the official Gautam Buddha University domain (@gbu.ac.in).
    """
    if not email:
        raise ValidationError("University email is required.")
    
    email = email.strip().lower()
    domain = email.split('@')[-1] if '@' in email else ''
    
    # Official university email domain check
    if domain != 'gbu.ac.in' and not domain.endswith('.gbu.ac.in'):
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
        ('club_admin', 'Club Administrator'),
        ('moderator', 'Community Moderator'),
        ('admin', 'University Administrator'),
    ]

    email = models.EmailField(unique=True)
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default='student')
    roll_number = models.CharField(max_length=50, blank=True, null=True, unique=True)
    is_email_verified = models.BooleanField(default=False)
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
    email = models.EmailField(db_index=True)
    roll_number = models.CharField(max_length=50)
    otp_code = models.CharField(max_length=6)
    verification_token = models.CharField(max_length=64, blank=True, default='')
    is_verified = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"OTP for {self.email} ({self.roll_number}) - Verified: {self.is_verified}"

    def is_expired(self):
        return timezone.now() > self.expires_at

    @classmethod
    def generate_otp_for_email(cls, email):
        roll_no = extract_roll_number_from_email(email)
        code = f"{random.randint(100000, 999999)}"
        token = uuid.uuid4().hex
        expires_at = timezone.now() + timezone.timedelta(minutes=15)
        
        # Invalidate older pending OTPs for this email
        cls.objects.filter(email__iexact=email, is_verified=False).delete()

        record = cls.objects.create(
            email=email.strip().lower(),
            roll_number=roll_no,
            otp_code=code,
            verification_token=token,
            expires_at=expires_at,
        )
        return record
