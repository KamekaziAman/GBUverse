from django.urls import path
from .views import (
    AcademicMetadataView,
    CurrentUserView,
    DemoUsersListView,
    ForgotPasswordRequestView,
    ForgotPasswordVerifyOTPView,
    LoginView,
    ResetPasswordView,
    Step1InitiateEmailView,
    Step2ResendOTPView,
    Step2VerifyOTPView,
    Step3CreatePasswordView,
    Step4ProfileSetupView,
    SwitchPersonaView,
)

urlpatterns = [
    # Multi-Step Account Creation & Profile Setup Flow
    path('step1-email/', Step1InitiateEmailView.as_view(), name='auth-step1-email'),
    path('step2-verify-otp/', Step2VerifyOTPView.as_view(), name='auth-step2-verify-otp'),
    path('step2-resend-otp/', Step2ResendOTPView.as_view(), name='auth-step2-resend-otp'),
    path('step3-create-password/', Step3CreatePasswordView.as_view(), name='auth-step3-create-password'),
    path('academic-metadata/', AcademicMetadataView.as_view(), name='auth-academic-metadata'),
    path('step4-profile-setup/', Step4ProfileSetupView.as_view(), name='auth-step4-profile-setup'),

    # Forgot Password & Password Reset OTP Flow
    path('forgot-password/', ForgotPasswordRequestView.as_view(), name='auth-forgot-password'),
    path('forgot-password/resend-otp/', ForgotPasswordRequestView.as_view(), name='auth-forgot-password-resend'),
    path('forgot-password/verify-otp/', ForgotPasswordVerifyOTPView.as_view(), name='auth-forgot-password-verify'),
    path('reset-password/', ResetPasswordView.as_view(), name='auth-reset-password'),

    # Auth & Session Endpoints
    path('login/', LoginView.as_view(), name='auth-login'),
    path('me/', CurrentUserView.as_view(), name='auth-me'),
    path('demo-users/', DemoUsersListView.as_view(), name='auth-demo-users'),
    path('switch-persona/', SwitchPersonaView.as_view(), name='auth-switch-persona'),
]
