from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from .models import User, EmailVerification

@admin.register(User)
class CustomUserAdmin(UserAdmin):
    list_display = ('username', 'email', 'role', 'roll_number', 'is_email_verified', 'is_staff')
    list_filter = ('role', 'is_email_verified', 'is_staff', 'is_superuser')
    search_fields = ('username', 'email', 'roll_number')

@admin.register(EmailVerification)
class EmailVerificationAdmin(admin.ModelAdmin):
    list_display = ('email', 'roll_number', 'otp_code', 'is_verified', 'created_at', 'expires_at')
    list_filter = ('is_verified',)
    search_fields = ('email', 'roll_number')
