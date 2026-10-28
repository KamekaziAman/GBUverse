from django.urls import path
from .views import (
    Step1InitiateEmailView,
    Step2VerifyOTPView,
    Step2ResendOTPView,
    Step3CreatePasswordView,
    AcademicMetadataView,
    Step4ProfileSetupView,
    LoginView,
    CurrentUserView,
    DemoUsersListView,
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

    # Existing auth & persona endpoints
    path('login/', LoginView.as_view(), name='auth-login'),
    path('me/', CurrentUserView.as_view(), name='auth-me'),
    path('demo-users/', DemoUsersListView.as_view(), name='auth-demo-users'),
    path('switch-persona/', SwitchPersonaView.as_view(), name='auth-switch-persona'),
]
