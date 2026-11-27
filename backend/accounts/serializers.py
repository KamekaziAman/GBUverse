from rest_framework import serializers
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from .models import (
    User,
    EmailVerification,
    extract_roll_number_from_email,
    is_allowed_university_domain,
)


def validate_safe_media_url(value, allow_data_image=True):
    """Ensure media URLs use http(s) or bounded image data URIs (reject javascript:/html)."""
    if not value:
        return value
    val = value.strip()
    lower = val.lower()
    if lower.startswith(('http://', 'https://')):
        return val
    if val.startswith('/media/') and '..' not in val and not val.startswith('//'):
        return val
    if allow_data_image and lower.startswith((
        'data:image/png;base64,',
        'data:image/jpeg;base64,',
        'data:image/jpg;base64,',
        'data:image/webp;base64,',
        'data:image/gif;base64,',
    )):
        if len(val) > 7 * 1024 * 1024:
            raise serializers.ValidationError("Image payload exceeds maximum allowed size (5MB).")
        return val
    raise serializers.ValidationError("Invalid media URL or unsupported image format.")


def _validate_otp_for_purpose(email, otp, purpose):
    verification = EmailVerification.objects.filter(
        email__iexact=email,
        purpose=purpose,
        is_verified=False,
        is_used=False,
    ).first()

    if not verification:
        raise serializers.ValidationError({"otp_code": "No pending verification code found. Please request a new code."})

    if verification.is_expired():
        raise serializers.ValidationError({"otp_code": "Verification code has expired. Please request a new code."})

    if verification.attempts >= EmailVerification.MAX_VERIFY_ATTEMPTS:
        raise serializers.ValidationError({"otp_code": "Too many failed verification attempts. Please request a new code."})

    if not verification.verify_otp(otp):
        verification.attempts += 1
        verification.save(update_fields=['attempts'])
        remaining = max(0, EmailVerification.MAX_VERIFY_ATTEMPTS - verification.attempts)
        if remaining == 0:
            raise serializers.ValidationError({"otp_code": "Maximum verification attempts exceeded. Please request a new code."})
        raise serializers.ValidationError({"otp_code": f"Invalid verification code. {remaining} attempt(s) remaining."})

    return verification


class UserSerializer(serializers.ModelSerializer):
    profile = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            'id', 'username', 'email', 'role', 'roll_number',
            'is_email_verified', 'profile', 'created_at'
        ]

    def get_profile(self, obj):
        if hasattr(obj, 'profile'):
            from profiles.serializers import ProfileDetailSerializer
            return ProfileDetailSerializer(obj.profile).data
        return None


class Step1EmailSerializer(serializers.Serializer):
    email = serializers.EmailField()

    def validate_email(self, value):
        email = value.strip().lower()
        domain = email.split('@')[-1] if '@' in email else ''

        if not is_allowed_university_domain(domain):
            raise serializers.ValidationError(
                "Only official university emails ending with @gbu.ac.in (e.g. 235UCD010@gbu.ac.in) are permitted."
            )

        roll_number = extract_roll_number_from_email(email)
        if not roll_number:
            raise serializers.ValidationError("Could not extract a valid roll number from the provided email.")

        existing_user = User.objects.filter(email__iexact=email).first()
        if existing_user:
            profile = getattr(existing_user, 'profile', None)
            if existing_user.is_email_verified or existing_user.has_usable_password() or (profile and profile.is_onboarded):
                raise serializers.ValidationError("An active account with this university email already exists. Please log in.")

        existing_roll = User.objects.filter(username__iexact=roll_number).first() or User.objects.filter(roll_number__iexact=roll_number).first()
        if existing_roll and existing_roll.email.lower() != email:
            raise serializers.ValidationError(f"An account with roll number {roll_number} is registered with another email.")

        return email


class Step2VerifyOTPSerializer(serializers.Serializer):
    email = serializers.EmailField()
    otp_code = serializers.CharField(max_length=6, min_length=6)

    def validate(self, attrs):
        email = attrs.get('email', '').strip().lower()
        otp = attrs.get('otp_code', '').strip()
        attrs['verification_record'] = _validate_otp_for_purpose(
            email, otp, EmailVerification.PURPOSE_REGISTRATION
        )
        return attrs


class Step3CreatePasswordSerializer(serializers.Serializer):
    email = serializers.EmailField(required=False, allow_blank=True)
    verification_token = serializers.CharField(max_length=128)
    password = serializers.CharField(write_only=True, min_length=6)
    password_confirm = serializers.CharField(write_only=True, min_length=6)

    def validate(self, attrs):
        token = attrs.get('verification_token', '').strip()
        email = attrs.get('email', '').strip().lower()
        pwd = attrs.get('password')
        pwd_confirm = attrs.get('password_confirm')

        if pwd != pwd_confirm:
            raise serializers.ValidationError({"password_confirm": "Passwords do not match."})

        if not token:
            raise serializers.ValidationError({"verification_token": "Verification token is required."})

        try:
            validate_password(pwd)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"password": list(exc.messages)})

        token_hash = EmailVerification.hash_token(token)
        qs = EmailVerification.objects.filter(
            verification_token_hash=token_hash,
            purpose=EmailVerification.PURPOSE_REGISTRATION,
            is_verified=True,
            is_used=False,
        )
        if email:
            qs = qs.filter(email__iexact=email)
        verification = qs.first()

        if not verification or verification.is_expired():
            raise serializers.ValidationError({"verification_token": "Email has not been verified or verification session has expired. Please verify again."})

        existing_user = User.objects.filter(email__iexact=verification.email).first()
        if existing_user and (existing_user.is_email_verified or existing_user.has_usable_password()):
            raise serializers.ValidationError({"email": "An active account with this university email already exists. Please log in."})

        attrs['email'] = verification.email
        attrs['roll_number'] = verification.roll_number
        attrs['verification_record'] = verification
        return attrs


class ForgotPasswordEmailSerializer(serializers.Serializer):
    email = serializers.EmailField()

    def validate_email(self, value):
        email = value.strip().lower()
        domain = email.split('@')[-1] if '@' in email else ''
        if not is_allowed_university_domain(domain):
            raise serializers.ValidationError(
                "Only official university emails ending with @gbu.ac.in are permitted."
            )
        return email


class ForgotPasswordVerifyOTPSerializer(serializers.Serializer):
    email = serializers.EmailField()
    otp_code = serializers.CharField(max_length=6, min_length=6)

    def validate(self, attrs):
        email = attrs.get('email', '').strip().lower()
        otp = attrs.get('otp_code', '').strip()
        attrs['verification_record'] = _validate_otp_for_purpose(
            email, otp, EmailVerification.PURPOSE_PASSWORD_RESET
        )
        return attrs


class ResetPasswordSerializer(serializers.Serializer):
    email = serializers.EmailField(required=False, allow_blank=True)
    reset_token = serializers.CharField(max_length=128)
    new_password = serializers.CharField(write_only=True, min_length=6)
    new_password_confirm = serializers.CharField(write_only=True, min_length=6)

    def validate(self, attrs):
        token = attrs.get('reset_token', '').strip()
        email = attrs.get('email', '').strip().lower()
        pwd = attrs.get('new_password')
        pwd_confirm = attrs.get('new_password_confirm')

        if pwd != pwd_confirm:
            raise serializers.ValidationError({"new_password_confirm": "Passwords do not match."})

        if not token:
            raise serializers.ValidationError({"reset_token": "Reset token is required."})

        try:
            validate_password(pwd)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"new_password": list(exc.messages)})

        token_hash = EmailVerification.hash_token(token)
        qs = EmailVerification.objects.filter(
            verification_token_hash=token_hash,
            purpose=EmailVerification.PURPOSE_PASSWORD_RESET,
            is_verified=True,
            is_used=False,
        )
        if email:
            qs = qs.filter(email__iexact=email)
        verification = qs.first()

        if not verification or verification.is_expired():
            raise serializers.ValidationError({"reset_token": "Reset session is invalid or has expired. Please request a new code."})

        user = User.objects.filter(email__iexact=verification.email, is_active=True, is_email_verified=True).first()
        if not user:
            raise serializers.ValidationError({"reset_token": "Reset session is invalid or has expired."})

        attrs['user'] = user
        attrs['verification_record'] = verification
        return attrs


class StudentProfileSetupSerializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=120)
    bio = serializers.CharField(max_length=500, required=False, allow_blank=True)
    avatar = serializers.CharField(required=False, allow_blank=True)
    school = serializers.CharField(max_length=150, required=False, allow_blank=True)
    department = serializers.CharField(max_length=150, required=False, allow_blank=True)
    course = serializers.CharField(max_length=100)
    branch = serializers.CharField(max_length=50, required=False, allow_blank=True)
    specialization = serializers.CharField(max_length=150, required=False, allow_blank=True)
    batch = serializers.CharField(max_length=50)

    def validate_avatar(self, value):
        return validate_safe_media_url(value, allow_data_image=True)


class LoginSerializer(serializers.Serializer):
    email = serializers.CharField(max_length=254)
    password = serializers.CharField(write_only=True)
