from rest_framework import serializers
from .models import User, EmailVerification, extract_roll_number_from_email
from django.core.exceptions import ValidationError
from django.utils import timezone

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
        
        # Must end with official university domain
        if domain != 'gbu.ac.in' and not domain.endswith('.gbu.ac.in'):
            raise serializers.ValidationError(
                "Only official university emails ending with @gbu.ac.in (e.g. 235UCD010@gbu.ac.in) are permitted."
            )
        
        roll_number = extract_roll_number_from_email(email)
        if not roll_number:
            raise serializers.ValidationError("Could not extract a valid roll number from the provided email.")

        existing_user = User.objects.filter(email__iexact=email).first()
        if existing_user:
            profile = getattr(existing_user, 'profile', None)
            if profile and profile.is_onboarded:
                raise serializers.ValidationError("An active account with this university email already exists. Please log in.")

        existing_roll = User.objects.filter(username__iexact=roll_number).first() or User.objects.filter(roll_number__iexact=roll_number).first()
        if existing_roll and existing_roll.email.lower() != email:
            raise serializers.ValidationError(f"An account with roll number {roll_number} is registered with another email.")

        return email

class Step2VerifyOTPSerializer(serializers.Serializer):
    email = serializers.EmailField()
    otp_code = serializers.CharField(max_length=6, min_length=6)

    def validate(self, attrs):
        email = attrs.get('email').strip().lower()
        otp = attrs.get('otp_code').strip()

        verification = EmailVerification.objects.filter(
            email__iexact=email,
            otp_code=otp
        ).first()

        if not verification:
            raise serializers.ValidationError({"otp_code": "Invalid verification code. Please check your email or resend."})

        if verification.is_expired():
            raise serializers.ValidationError({"otp_code": "Verification code has expired. Please request a new code."})

        attrs['verification_record'] = verification
        return attrs

class Step3CreatePasswordSerializer(serializers.Serializer):
    email = serializers.EmailField(required=False, allow_blank=True)
    verification_token = serializers.CharField(max_length=64)
    password = serializers.CharField(write_only=True, min_length=6)
    password_confirm = serializers.CharField(write_only=True, min_length=6)

    def validate(self, attrs):
        token = attrs.get('verification_token', '').strip()
        email = attrs.get('email', '').strip().lower()
        pwd = attrs.get('password')
        pwd_confirm = attrs.get('password_confirm')

        if pwd != pwd_confirm:
            raise serializers.ValidationError({"password_confirm": "Passwords do not match."})

        # Look up verification record by unique token
        if email:
            verification = EmailVerification.objects.filter(
                email__iexact=email,
                verification_token=token,
                is_verified=True
            ).first()
        else:
            verification = EmailVerification.objects.filter(
                verification_token=token,
                is_verified=True
            ).first()

        if not verification:
            raise serializers.ValidationError({"verification_token": "Email has not been verified or verification session has expired. Please verify again."})

        attrs['email'] = verification.email
        attrs['roll_number'] = verification.roll_number
        attrs['verification_record'] = verification
        return attrs

class StudentProfileSetupSerializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=120)
    roll_number = serializers.CharField(max_length=50, required=False, allow_blank=True)
    email = serializers.CharField(required=False, allow_blank=True)
    bio = serializers.CharField(max_length=500, required=False, allow_blank=True)
    avatar = serializers.CharField(required=False, allow_blank=True)
    school = serializers.CharField(max_length=150, required=False, allow_blank=True)
    department = serializers.CharField(max_length=150, required=False, allow_blank=True)
    course = serializers.CharField(max_length=100)
    branch = serializers.CharField(max_length=50, required=False, allow_blank=True)
    specialization = serializers.CharField(max_length=150, required=False, allow_blank=True)
    batch = serializers.CharField(max_length=50)

class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)
