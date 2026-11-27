import hashlib
import hmac
import logging
import time

from django.conf import settings
from django.core.cache import cache
from rest_framework import permissions, status, views
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle

from profiles.models import Profile
from profiles.serializers import ProfileDetailSerializer

from .academic_metadata import GBU_ACADEMIC_DATA
from .authentication import generate_jwt_token
from .email_service import is_brevo_configured, send_otp_via_brevo
from .models import DailyEmailQuota, EmailVerification, User, extract_roll_number_from_email
from .serializers import (
    ForgotPasswordEmailSerializer,
    ForgotPasswordVerifyOTPSerializer,
    LoginSerializer,
    ResetPasswordSerializer,
    Step1EmailSerializer,
    Step2VerifyOTPSerializer,
    Step3CreatePasswordSerializer,
    StudentProfileSetupSerializer,
    UserSerializer,
)

logger = logging.getLogger(__name__)

EMAIL_SEND_WINDOW_SECONDS = 900  # 15 minutes
EMAIL_MAX_SENDS_PER_WINDOW = 5


def _email_cache_key(prefix, purpose, email):
    secret = getattr(settings, 'OTP_SECRET', '') or settings.SECRET_KEY
    digest = hmac.new(
        secret.encode('utf-8'),
        f"{purpose}:{email.strip().lower()}".encode('utf-8'),
        hashlib.sha256,
    ).hexdigest()[:24]
    return f"gbu_otp_{prefix}_{digest}"


def _check_email_cooldown_and_window(purpose, email):
    """Returns (allowed: bool, retry_after: int, reason: str)."""
    cooldown_key = _email_cache_key('cd', purpose, email)
    window_key = _email_cache_key('win', purpose, email)
    now = int(time.time())

    cd_until = cache.get(cooldown_key)
    if cd_until and cd_until > now:
        wait_secs = int(cd_until - now)
        return False, wait_secs, f"Please wait {wait_secs} seconds before requesting another verification code."

    sends_count = cache.get(window_key, 0)
    if sends_count >= EMAIL_MAX_SENDS_PER_WINDOW:
        return False, EMAIL_SEND_WINDOW_SECONDS, "Too many OTP requests for this email address. Please try again in 15 minutes."

    return True, 0, ''


def _record_email_send(purpose, email):
    cooldown_key = _email_cache_key('cd', purpose, email)
    window_key = _email_cache_key('win', purpose, email)
    now = int(time.time())
    cache.set(cooldown_key, now + EmailVerification.RESEND_COOLDOWN_SECONDS, timeout=EmailVerification.RESEND_COOLDOWN_SECONDS)

    current = cache.get(window_key)
    if current is None:
        cache.set(window_key, 1, timeout=EMAIL_SEND_WINDOW_SECONDS)
    else:
        try:
            cache.incr(window_key)
        except ValueError:
            cache.set(window_key, int(current) + 1, timeout=EMAIL_SEND_WINDOW_SECONDS)


def _smtp_error_response(send_result):
    if send_result.code in ('DAILY_QUOTA_EXCEEDED', 'SMTP_QUOTA_EXCEEDED'):
        return Response(
            {'error': send_result.error, 'code': send_result.code},
            status=status.HTTP_429_TOO_MANY_REQUESTS,
        )
    return Response(
        {'error': send_result.error, 'code': send_result.code},
        status=status.HTTP_503_SERVICE_UNAVAILABLE,
    )


class Step1InitiateEmailView(views.APIView):
    """
    Step 1: Registration University Email
    Generates a cryptographically secure 6-digit OTP (5-min expiry, keyed-hash stored),
    enforces 60s cooldown + IP/email rate limiting + Brevo quota protection, and dispatches via Nodemailer.
    """
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'otp'

    def post(self, request):
        serializer = Step1EmailSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        email = serializer.validated_data['email']
        roll_number = extract_roll_number_from_email(email)

        allowed, retry_after, reason = _check_email_cooldown_and_window(
            EmailVerification.PURPOSE_REGISTRATION, email
        )
        if not allowed:
            return Response(
                {'error': reason, 'retry_after': retry_after},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )

        verification, raw_otp = EmailVerification.generate_otp_for_email(
            email, purpose=EmailVerification.PURPOSE_REGISTRATION
        )
        send_result = send_otp_via_brevo(
            to_email=email,
            otp_code=raw_otp,
            purpose=EmailVerification.PURPOSE_REGISTRATION,
            roll_number=roll_number,
            expires_minutes=EmailVerification.OTP_EXPIRY_MINUTES,
        )

        if not send_result.ok:
            verification.delete()
            return _smtp_error_response(send_result)

        _record_email_send(EmailVerification.PURPOSE_REGISTRATION, email)
        return Response({
            'success': True,
            'email': email,
            'roll_number': roll_number,
            'expires_in_minutes': EmailVerification.OTP_EXPIRY_MINUTES,
            'cooldown_seconds': EmailVerification.RESEND_COOLDOWN_SECONDS,
            'message': f"A 6-digit verification code has been sent to {email}. It expires in {EmailVerification.OTP_EXPIRY_MINUTES} minutes.",
        }, status=status.HTTP_200_OK)


class Step2VerifyOTPView(views.APIView):
    """
    Step 2: Email Verification (single-use OTP, max 5 attempts, 5-min expiry).
    """
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'otp'

    def post(self, request):
        serializer = Step2VerifyOTPSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        verification = serializer.validated_data['verification_record']
        raw_token = verification.issue_verification_token()

        return Response({
            'success': True,
            'email': verification.email,
            'roll_number': verification.roll_number,
            'verification_token': raw_token,
            'message': "University email verified successfully! Please set your password."
        }, status=status.HTTP_200_OK)


class Step2ResendOTPView(views.APIView):
    """
    Step 2: Resend Registration OTP (enforces 60s cooldown, GBU domain, and Brevo quota).
    """
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'otp'

    def post(self, request):
        serializer = Step1EmailSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        email = serializer.validated_data['email']
        allowed, retry_after, reason = _check_email_cooldown_and_window(
            EmailVerification.PURPOSE_REGISTRATION, email
        )
        if not allowed:
            return Response(
                {'error': reason, 'retry_after': retry_after},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )

        verification, raw_otp = EmailVerification.generate_otp_for_email(
            email, purpose=EmailVerification.PURPOSE_REGISTRATION
        )
        send_result = send_otp_via_brevo(
            to_email=email,
            otp_code=raw_otp,
            purpose=EmailVerification.PURPOSE_REGISTRATION,
            roll_number=verification.roll_number,
            expires_minutes=EmailVerification.OTP_EXPIRY_MINUTES,
        )

        if not send_result.ok:
            verification.delete()
            return _smtp_error_response(send_result)

        _record_email_send(EmailVerification.PURPOSE_REGISTRATION, email)
        return Response({
            'success': True,
            'email': email,
            'roll_number': verification.roll_number,
            'expires_in_minutes': EmailVerification.OTP_EXPIRY_MINUTES,
            'cooldown_seconds': EmailVerification.RESEND_COOLDOWN_SECONDS,
            'message': f"New verification code sent to {email}. It expires in {EmailVerification.OTP_EXPIRY_MINUTES} minutes.",
        }, status=status.HTTP_200_OK)


class Step3CreatePasswordView(views.APIView):
    """
    Step 3: Password Creation (consumes single-use verification token).
    """
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'otp'

    def post(self, request):
        serializer = Step3CreatePasswordSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        email = serializer.validated_data['email']
        roll_number = serializer.validated_data['roll_number']
        password = serializer.validated_data['password']
        verification = serializer.validated_data['verification_record']

        user = User.objects.create_user(
            username=roll_number,
            email=email,
            role='student',
            roll_number=roll_number,
            is_email_verified=True,
        )
        user.set_password(password)
        user.save()

        verification.is_used = True
        verification.verification_token_hash = ''
        verification.save(update_fields=['is_used', 'verification_token_hash'])

        Profile.objects.get_or_create(
            user=user,
            defaults={
                'display_name': roll_number,
                'roll_number': roll_number,
                'wallet_or_uid': roll_number,
                'department': '',
                'course': '',
                'specialization': '',
                'batch': '',
                'is_onboarded': False,
            }
        )

        token = generate_jwt_token(user)

        return Response({
            'success': True,
            'message': 'Account created successfully! Proceeding to Student Profile Setup.',
            'token': token,
            'roll_number': roll_number,
            'requires_profile_setup': True,
            'user': UserSerializer(user).data,
        }, status=status.HTTP_201_CREATED)


class ForgotPasswordRequestView(views.APIView):
    """
    Initiates or resends a password-reset OTP.
    Anti-enumeration: returns identical generic 200 response whether or not the account exists,
    and applies the exact same 60s cooldown & rate limits across all valid GBU emails.
    """
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'password_reset'

    GENERIC_MSG = "If an account with that university email exists, a 6-digit verification code has been sent."

    def post(self, request):
        serializer = ForgotPasswordEmailSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        email = serializer.validated_data['email']

        allowed, retry_after, reason = _check_email_cooldown_and_window(
            EmailVerification.PURPOSE_PASSWORD_RESET, email
        )
        if not allowed:
            return Response(
                {'error': reason, 'retry_after': retry_after},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )

        is_locmem = getattr(settings, 'EMAIL_BACKEND', '') == 'django.core.mail.backends.locmem.EmailBackend'
        if not is_locmem and not is_brevo_configured():
            return Response(
                {'error': 'Email verification service is not configured on the server.', 'code': 'SMTP_NOT_CONFIGURED'},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        daily_limit = getattr(settings, 'BREVO_DAILY_EMAIL_LIMIT', 280)
        if not DailyEmailQuota.has_remaining_quota(limit=daily_limit):
            return Response(
                {'error': 'Daily email verification quota reached. Please try again tomorrow.', 'code': 'DAILY_QUOTA_EXCEEDED'},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )

        user = User.objects.filter(email__iexact=email, is_active=True, is_email_verified=True).first()
        if user:
            verification, raw_otp = EmailVerification.generate_otp_for_email(
                email, purpose=EmailVerification.PURPOSE_PASSWORD_RESET
            )
            send_result = send_otp_via_brevo(
                to_email=email,
                otp_code=raw_otp,
                purpose=EmailVerification.PURPOSE_PASSWORD_RESET,
                roll_number=user.roll_number or user.username,
                expires_minutes=EmailVerification.OTP_EXPIRY_MINUTES,
            )
            if not send_result.ok:
                verification.delete()
                return _smtp_error_response(send_result)

        _record_email_send(EmailVerification.PURPOSE_PASSWORD_RESET, email)
        return Response({
            'success': True,
            'email': email,
            'expires_in_minutes': EmailVerification.OTP_EXPIRY_MINUTES,
            'cooldown_seconds': EmailVerification.RESEND_COOLDOWN_SECONDS,
            'message': self.GENERIC_MSG,
        }, status=status.HTTP_200_OK)


class ForgotPasswordVerifyOTPView(views.APIView):
    """
    Verifies a 6-digit password reset OTP and issues a single-use reset token.
    """
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'password_reset'

    def post(self, request):
        serializer = ForgotPasswordVerifyOTPSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        verification = serializer.validated_data['verification_record']
        raw_reset_token = verification.issue_verification_token()

        return Response({
            'success': True,
            'email': verification.email,
            'reset_token': raw_reset_token,
            'message': 'Code verified. Please enter your new password.',
        }, status=status.HTTP_200_OK)


class ResetPasswordView(views.APIView):
    """
    Resets password using a verified single-use reset token and invalidates existing JWT sessions.
    """
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'password_reset'

    def post(self, request):
        serializer = ResetPasswordSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        user = serializer.validated_data['user']
        verification = serializer.validated_data['verification_record']
        new_password = serializer.validated_data['new_password']

        user.set_password(new_password)
        user.token_version += 1
        user.save(update_fields=['password', 'token_version'])

        verification.is_used = True
        verification.verification_token_hash = ''
        verification.save(update_fields=['is_used', 'verification_token_hash'])

        return Response({
            'success': True,
            'message': 'Password reset successfully! Please sign in with your new password.',
        }, status=status.HTTP_200_OK)


class AcademicMetadataView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        return Response(GBU_ACADEMIC_DATA)


class Step4ProfileSetupView(views.APIView):
    """
    Step 4: Student Profile Setup
    Requires authenticated JWT from Step 3 and binds strictly to request.user.
    """
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = StudentProfileSetupSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        user = request.user
        profile, _ = Profile.objects.get_or_create(user=user)
        roll_no = user.roll_number or user.username

        profile.display_name = serializer.validated_data['full_name']
        profile.roll_number = roll_no
        profile.wallet_or_uid = roll_no
        school_val = serializer.validated_data.get('school', '')
        dept_val = serializer.validated_data.get('department', '') or school_val or 'School of ICT'
        profile.department = dept_val
        if school_val:
            profile.school = school_val
        profile.course = serializer.validated_data['course']
        profile.branch = serializer.validated_data.get('branch', '')
        profile.specialization = serializer.validated_data.get('specialization', '')
        profile.batch = serializer.validated_data['batch']

        bio = serializer.validated_data.get('bio', '')
        if bio:
            profile.bio = bio

        avatar = serializer.validated_data.get('avatar', '')
        if avatar:
            profile.avatar = avatar
        elif not profile.avatar:
            profile.avatar = f"https://api.dicebear.com/7.x/notionists/svg?seed={profile.roll_number}"

        if school_val:
            school_map = {
                'SOICT': 'School of ICT (SOICT)',
                'SOM': 'School of Management (SOM)',
                'SOE': 'School of Engineering (SOE)',
                'SOBT': 'School of Biotechnology (SOBT)',
                'SOBAS': 'School of Basic & Applied Sciences (SOBAS)',
                'SOLJG': 'School of Law, Justice & Governance (SOLJG)',
                'SOHSS': 'School of Humanities & Social Sciences (SOHSS)',
                'SOBVS': 'School of Buddhist Studies (SOBVS)',
            }
            profile.school = school_map.get(school_val, school_val)
        else:
            dept_name = profile.department.lower()
            if 'computer' in dept_name or 'information' in dept_name or 'electronics' in dept_name or 'soict' in dept_name:
                profile.school = 'School of ICT'
            elif 'biotech' in dept_name:
                profile.school = 'School of Biotechnology'
            elif 'management' in dept_name:
                profile.school = 'School of Management'
            elif 'mechanical' in dept_name or 'civil' in dept_name or 'engineering' in dept_name:
                profile.school = 'School of Engineering'
            elif 'law' in dept_name:
                profile.school = 'School of Law, Justice & Governance'
            else:
                profile.school = 'Gautam Buddha University'

        if '–' in profile.batch or '-' in profile.batch:
            start_yr = profile.batch.replace('–', '-').split('-')[0].strip()
            if start_yr.isdigit():
                yr_diff = 2026 - int(start_yr) + 1
                if yr_diff == 1:
                    profile.academic_year = '1st Year'
                elif yr_diff == 2:
                    profile.academic_year = '2nd Year'
                elif yr_diff == 3:
                    profile.academic_year = '3rd Year'
                elif yr_diff >= 4:
                    profile.academic_year = f"{yr_diff}th Year"

        profile.is_onboarded = True
        profile.save()

        token = generate_jwt_token(user)

        return Response({
            'success': True,
            'message': 'Student profile setup completed successfully! Welcome to GBU Social Media.',
            'token': token,
            'user': UserSerializer(user).data,
            'profile': ProfileDetailSerializer(profile).data,
        }, status=status.HTTP_200_OK)


class LoginView(views.APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'login'

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        identifier = serializer.validated_data['email'].strip().lower()
        password = serializer.validated_data['password']

        user = User.objects.filter(email__iexact=identifier).first()
        if not user:
            user = User.objects.filter(roll_number__iexact=identifier).first()
        if not user:
            user = User.objects.filter(username__iexact=identifier).first()

        if user and user.is_active and user.check_password(password):
            if not user.is_email_verified:
                return Response(
                    {'error': 'Your university email is not verified. Please complete email verification first.'},
                    status=status.HTTP_403_FORBIDDEN,
                )

            token = generate_jwt_token(user)
            profile = getattr(user, 'profile', None)
            requires_setup = not profile.is_onboarded if profile else True

            return Response({
                'message': 'Login successful',
                'token': token,
                'user': UserSerializer(user).data,
                'requires_profile_setup': requires_setup,
            })

        return Response({'error': 'Invalid university email or password.'}, status=status.HTTP_401_UNAUTHORIZED)


class CurrentUserView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        return Response(UserSerializer(request.user).data)


class DemoUsersListView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        if not settings.DEBUG:
            return Response({'error': 'Demo endpoints are disabled in production.'}, status=status.HTTP_403_FORBIDDEN)
        demo_users = User.objects.filter(is_superuser=False)[:6]
        return Response(UserSerializer(demo_users, many=True).data)


class SwitchPersonaView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        if not settings.DEBUG:
            return Response({'error': 'Persona switching is disabled in production.'}, status=status.HTTP_403_FORBIDDEN)
        user_id = request.data.get('user_id')
        user = User.objects.filter(pk=user_id).first() if user_id else User.objects.filter(is_superuser=False).first()
        if not user:
            return Response({'error': 'User not found'}, status=status.HTTP_404_NOT_FOUND)
        if (user.is_superuser or user.role == 'admin') and not (request.user.is_superuser or request.user.role == 'admin'):
            return Response({'error': 'Cannot escalate privileges to administrator.'}, status=status.HTTP_403_FORBIDDEN)

        token = generate_jwt_token(user)
        return Response({
            'message': f'Switched to {user.username}',
            'token': token,
            'user': UserSerializer(user).data
        })
