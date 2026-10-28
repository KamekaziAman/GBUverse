from rest_framework import status, views, permissions
from rest_framework.response import Response
from django.contrib.auth import authenticate
from .models import User, EmailVerification, extract_roll_number_from_email
from .serializers import (
    UserSerializer, 
    LoginSerializer,
    Step1EmailSerializer,
    Step2VerifyOTPSerializer,
    Step3CreatePasswordSerializer,
    StudentProfileSetupSerializer,
)
from .authentication import generate_jwt_token
from .academic_metadata import GBU_ACADEMIC_DATA
from profiles.models import Profile
from profiles.serializers import ProfileDetailSerializer

from django.core.mail import send_mail
from django.conf import settings
import logging

logger = logging.getLogger(__name__)

def send_otp_email(to_email, roll_number, otp_code):
    """
    Sends university verification OTP email using Brevo SMTP.
    """
    subject = f"Your GBUverse Verification Code: {otp_code}"
    message = f"""Hello,

Welcome to GBUverse — Gautam Buddha University's Digital Campus & Social Platform!

Your 6-digit university verification code for Roll No. {roll_number} is:

  {otp_code}

This code will expire in 10 minutes. Please enter it in your registration screen to verify your university identity.

If you did not initiate this request, you can safely ignore this email.

Best regards,
GBUverse Campus Team
Gautam Buddha University
"""
    html_message = f"""
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 32px 24px; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px;">
        <div style="text-align: center; margin-bottom: 24px;">
            <div style="display: inline-block; width: 44px; height: 44px; line-height: 44px; border-radius: 12px; background: #059669; color: #ffffff; font-weight: 700; font-size: 20px;">G</div>
            <h1 style="color: #0f172a; font-size: 20px; font-weight: 700; margin: 12px 0 4px 0;">GBUverse Verification</h1>
            <p style="color: #64748b; font-size: 13px; margin: 0;">Gautam Buddha University Digital Campus</p>
        </div>
        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 20px; text-align: center; margin: 20px 0;">
            <p style="color: #475569; font-size: 13px; margin-top: 0; margin-bottom: 8px;">Your 6-digit verification code for Roll No: <strong style="color: #0f172a;">{roll_number}</strong></p>
            <div style="font-size: 36px; font-weight: 800; letter-spacing: 6px; color: #059669; font-family: monospace; padding: 8px 0;">{otp_code}</div>
            <p style="color: #94a3b8; font-size: 12px; margin-bottom: 0;">Valid for 10 minutes. Do not share this code.</p>
        </div>
        <p style="color: #64748b; font-size: 13px; line-height: 1.6;">Enter this code on the registration page to verify your official university email and proceed with setting up your profile.</p>
        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
        <p style="color: #94a3b8; font-size: 11px; text-align: center; margin: 0;">&copy; 2026 GBUverse. Gautam Buddha University, Greater Noida, UP, India.</p>
    </div>
    """
    try:
        from_email = getattr(settings, 'DEFAULT_FROM_EMAIL', None) or settings.EMAIL_HOST_USER
        send_mail(
            subject=subject,
            message=message,
            from_email=from_email,
            recipient_list=[to_email],
            html_message=html_message,
            fail_silently=False,
        )
        logger.info(f"Verification email dispatched to {to_email}")
        return True
    except Exception as e:
        logger.error(f"Failed to dispatch email via SMTP: {e}")
        print(f"[GBU SOCIAL SMTP ERROR] Could not send email to {to_email}: {e}")
        return False

class Step1InitiateEmailView(views.APIView):
    """
    Step 1: University Email
    - Validates email belongs to @gbu.ac.in.
    - Extracts ONLY the roll number (e.g. 235UCD010@gbu.ac.in -> 235UCD010).
    - Generates verification OTP and dispatches via Brevo SMTP.
    """
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = Step1EmailSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        email = serializer.validated_data['email']
        roll_number = extract_roll_number_from_email(email)
        
        verification = EmailVerification.generate_otp_for_email(email)

        # Dispatch via Brevo SMTP
        email_sent = send_otp_email(email, roll_number, verification.otp_code)

        print(f"\n==========================================")
        print(f"[GBU SOCIAL] Verification Code for {email} ({roll_number}): {verification.otp_code} (SMTP sent: {email_sent})")
        print(f"==========================================\n")

        return Response({
            'success': True,
            'email': email,
            'roll_number': roll_number,
            'message': f"A 6-digit verification code has been sent to {email}.",
            'email_sent': email_sent,
            'otp_code': verification.otp_code, # Kept for testing convenience
        }, status=status.HTTP_200_OK)

class Step2VerifyOTPView(views.APIView):
    """
    Step 2: Email Verification
    - Validates 6-digit OTP code sent to official email.
    - Returns a verification token for password creation.
    """
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = Step2VerifyOTPSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        verification = serializer.validated_data['verification_record']
        verification.is_verified = True
        verification.save()

        return Response({
            'success': True,
            'email': verification.email,
            'roll_number': verification.roll_number,
            'verification_token': verification.verification_token,
            'message': "University email verified successfully! Please set your password."
        }, status=status.HTTP_200_OK)

class Step2ResendOTPView(views.APIView):
    """
    Step 2: Resend OTP option
    """
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        email = request.data.get('email', '').strip().lower()
        if not email or '@' not in email:
            return Response({'error': 'Valid university email is required.'}, status=status.HTTP_400_BAD_REQUEST)

        verification = EmailVerification.generate_otp_for_email(email)
        email_sent = send_otp_email(email, verification.roll_number, verification.otp_code)
        print(f"\n[GBU SOCIAL RESEND] New OTP for {email}: {verification.otp_code} (SMTP sent: {email_sent})\n")

        return Response({
            'success': True,
            'email': email,
            'roll_number': verification.roll_number,
            'message': f"New verification code sent to {email}.",
            'email_sent': email_sent,
            'otp_code': verification.otp_code,
        })

class Step3CreatePasswordView(views.APIView):
    """
    Step 3: Password
    - Sets password and confirmation.
    - Creates authenticated user account where username = roll_number.
    - Returns JWT token and flags profile setup as required.
    """
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = Step3CreatePasswordSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        email = serializer.validated_data['email']
        roll_number = serializer.validated_data['roll_number']
        password = serializer.validated_data['password']

        # Fetch existing user or create new student account
        user = User.objects.filter(email__iexact=email).first() or User.objects.filter(username__iexact=roll_number).first()
        if user:
            user.set_password(password)
            user.is_email_verified = True
            user.roll_number = roll_number
            user.save()
        else:
            user = User.objects.create_user(
                username=roll_number,
                email=email,
                role='student',
                roll_number=roll_number,
                is_email_verified=True,
            )
            user.set_password(password)
            user.save()

        # Create base StudentProfile awaiting academic details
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

class AcademicMetadataView(views.APIView):
    """
    Returns available Gautam Buddha University departments, courses, specializations, and batches.
    """
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        return Response(GBU_ACADEMIC_DATA)

class Step4ProfileSetupView(views.APIView):
    """
    Step 4: Student Profile Setup
    - Full Name (required)
    - Roll Number (auto-populated and read-only from authenticated student)
    - Bio (optional)
    - Department (selected)
    - Course (selected based on department)
    - Specialization (optional, only shown when available)
    - Batch (selected)
    - Profile Picture (optional)
    """
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = StudentProfileSetupSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        roll_no = (request.data.get('roll_number') or serializer.validated_data.get('roll_number') or '').strip().upper()
        email = (request.data.get('email') or serializer.validated_data.get('email') or '').strip().lower()

        # Prioritize locating user by student's roll number or email from onboarding
        user = None
        if roll_no:
            user = User.objects.filter(roll_number__iexact=roll_no).first() or User.objects.filter(username__iexact=roll_no).first()
        if not user and email:
            user = User.objects.filter(email__iexact=email).first()
        if not user and request.user and request.user.is_authenticated:
            user = request.user
        if not user:
            user = User.objects.last()

        if not user:
            return Response({'error': 'User session not found. Please log in.'}, status=status.HTTP_401_UNAUTHORIZED)

        if roll_no:
            user.roll_number = roll_no
            user.save(update_fields=['roll_number'])

        profile, _ = Profile.objects.get_or_create(user=user)
        
        # Save academic profile fields
        profile.display_name = serializer.validated_data['full_name']
        profile.roll_number = roll_no or user.roll_number or user.username
        profile.wallet_or_uid = profile.roll_number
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
            # Default stylish student avatar
            profile.avatar = f"https://api.dicebear.com/7.x/notionists/svg?seed={profile.roll_number}"

        # Assign school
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

        # Calculate academic year from batch
        if '–' in profile.batch or '-' in profile.batch:
            start_yr = profile.batch.replace('–', '-').split('-')[0].strip()
            if start_yr.isdigit():
                yr_diff = 2026 - int(start_yr) + 1
                if yr_diff == 1: profile.academic_year = '1st Year'
                elif yr_diff == 2: profile.academic_year = '2nd Year'
                elif yr_diff == 3: profile.academic_year = '3rd Year'
                elif yr_diff >= 4: profile.academic_year = f"{yr_diff}th Year"
        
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

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        identifier = serializer.validated_data['email'].strip().lower()
        password = serializer.validated_data['password']

        # Support login by email OR roll_number
        user = User.objects.filter(email__iexact=identifier).first()
        if not user:
            user = User.objects.filter(roll_number__iexact=identifier).first()
        if not user:
            user = User.objects.filter(username__iexact=identifier).first()

        if user and user.check_password(password):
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
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        if request.user and request.user.is_authenticated:
            return Response(UserSerializer(request.user).data)
        return Response({'detail': 'Not authenticated'}, status=status.HTTP_401_UNAUTHORIZED)

class DemoUsersListView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        demo_users = User.objects.all()[:6]
        return Response(UserSerializer(demo_users, many=True).data)

class SwitchPersonaView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        user_id = request.data.get('user_id')
        user = User.objects.filter(pk=user_id).first() if user_id else User.objects.first()
        if not user:
            return Response({'error': 'User not found'}, status=status.HTTP_404_NOT_FOUND)
        
        token = generate_jwt_token(user)
        return Response({
            'message': f'Switched to {user.username}',
            'token': token,
            'user': UserSerializer(user).data
        })
