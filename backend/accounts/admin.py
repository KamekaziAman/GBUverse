from django import forms
from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from django.contrib.auth.forms import UserCreationForm

from profiles.models import Profile
from .models import DailyEmailQuota, EmailVerification, User, extract_roll_number_from_email


class ProfileInline(admin.StackedInline):
    model = Profile
    can_delete = False
    fk_name = 'user'
    extra = 0
    fields = (
        'display_name',
        'roll_number',
        'bio',
        'avatar',
        'school',
        'department',
        'course',
        'branch',
        'specialization',
        'academic_year',
        'batch',
        'is_verified',
        'is_onboarded',
    )


class CustomUserCreationForm(UserCreationForm):
    email = forms.EmailField(
        required=True,
        label='University Email',
        help_text='Official email address (e.g. 235ucd010@gbu.ac.in).',
    )
    username = forms.CharField(
        required=False,
        max_length=150,
        help_text='Optional. Auto-generated from email prefix if left blank.',
    )
    role = forms.ChoiceField(choices=User.ROLE_CHOICES, initial='student')
    roll_number = forms.CharField(
        required=False,
        max_length=50,
        help_text='Optional. Auto-extracted from email prefix if left blank.',
    )
    is_email_verified = forms.BooleanField(required=False, initial=True, label='Email Verified')

    # Registration profile fields (matching Step 4 registration form)
    full_name = forms.CharField(max_length=120, required=True, label='Full Name')
    bio = forms.CharField(required=False, widget=forms.Textarea(attrs={'rows': 3}), label='Bio')
    avatar = forms.CharField(required=False, label='Avatar URL')
    school = forms.CharField(max_length=150, required=False, initial='School of ICT', label='School')
    department = forms.CharField(
        max_length=150,
        required=False,
        initial='Computer Science & Engineering',
        label='Department',
    )
    course = forms.CharField(max_length=100, required=True, initial='B.Tech', label='Course')
    branch = forms.CharField(max_length=50, required=False, label='Branch (e.g. CSE, IT)')
    specialization = forms.CharField(max_length=150, required=False, label='Specialization')
    academic_year = forms.CharField(max_length=30, required=False, initial='1st Year', label='Academic Year')
    batch = forms.CharField(max_length=30, required=True, initial='2023–2027', label='Batch')
    is_profile_verified = forms.BooleanField(required=False, initial=True, label='Verified Campus Badge')
    is_onboarded = forms.BooleanField(required=False, initial=True, label='Onboarding Completed')

    class Meta:
        model = User
        fields = ('email', 'username', 'role', 'roll_number', 'is_email_verified')

    def clean_email(self):
        email = self.cleaned_data['email'].strip().lower()
        if User.objects.filter(email__iexact=email).exists():
            raise forms.ValidationError('A user with this email already exists.')
        return email

    def clean_username(self):
        username = (self.cleaned_data.get('username') or '').strip()
        if not username:
            email = (self.cleaned_data.get('email') or '').strip().lower()
            base = email.split('@')[0] if '@' in email else 'gbu_user'
            candidate = base
            suffix = 1
            while User.objects.filter(username__iexact=candidate).exists():
                candidate = f'{base}_{suffix}'
                suffix += 1
            return candidate
        if User.objects.filter(username__iexact=username).exists():
            raise forms.ValidationError('A user with this username already exists.')
        return username

    def clean_roll_number(self):
        roll = (self.cleaned_data.get('roll_number') or '').strip().upper()
        if not roll:
            email = (self.cleaned_data.get('email') or '').strip().lower()
            roll = extract_roll_number_from_email(email)
        if roll and User.objects.filter(roll_number__iexact=roll).exists():
            raise forms.ValidationError('A user with this roll number already exists.')
        return roll or None

    def save_profile(self, user):
        Profile.objects.update_or_create(
            user=user,
            defaults={
                'display_name': self.cleaned_data['full_name'].strip(),
                'roll_number': user.roll_number or '',
                'bio': (self.cleaned_data.get('bio') or '').strip(),
                'avatar': (self.cleaned_data.get('avatar') or '').strip(),
                'school': (self.cleaned_data.get('school') or 'School of ICT').strip(),
                'department': (self.cleaned_data.get('department') or 'Computer Science & Engineering').strip(),
                'course': self.cleaned_data['course'].strip(),
                'branch': (self.cleaned_data.get('branch') or '').strip(),
                'specialization': (self.cleaned_data.get('specialization') or '').strip(),
                'academic_year': (self.cleaned_data.get('academic_year') or '1st Year').strip(),
                'batch': self.cleaned_data['batch'].strip(),
                'is_verified': bool(self.cleaned_data.get('is_profile_verified')),
                'is_onboarded': bool(self.cleaned_data.get('is_onboarded')),
            },
        )

    def save(self, commit=True):
        user = super().save(commit=False)
        user.email = self.cleaned_data['email']
        user.username = self.cleaned_data['username']
        user.role = self.cleaned_data['role']
        user.roll_number = self.cleaned_data['roll_number']
        user.is_email_verified = bool(self.cleaned_data.get('is_email_verified'))
        if commit:
            user.save()
            self.save_profile(user)
        return user


@admin.register(User)
class CustomUserAdmin(UserAdmin):
    add_form = CustomUserCreationForm
    inlines = (ProfileInline,)
    list_display = ('username', 'email', 'role', 'roll_number', 'is_email_verified', 'is_staff')
    list_filter = ('role', 'is_email_verified', 'is_staff', 'is_superuser')
    search_fields = ('username', 'email', 'roll_number')
    ordering = ('-created_at',)

    fieldsets = (
        (None, {'fields': ('email', 'username', 'password')}),
        ('Campus Account', {'fields': ('role', 'roll_number', 'is_email_verified', 'token_version')}),
        ('Permissions', {'fields': ('is_active', 'is_staff', 'is_superuser', 'groups', 'user_permissions')}),
        ('Important dates', {'fields': ('last_login', 'date_joined')}),
    )

    add_fieldsets = (
        (
            'University Account & Password',
            {
                'classes': ('wide',),
                'fields': (
                    'email',
                    'username',
                    'role',
                    'roll_number',
                    'is_email_verified',
                    'password1',
                    'password2',
                ),
            },
        ),
        (
            'Registration Profile Details',
            {
                'classes': ('wide',),
                'fields': (
                    'full_name',
                    'bio',
                    'avatar',
                    'school',
                    'department',
                    'course',
                    'branch',
                    'specialization',
                    'academic_year',
                    'batch',
                    'is_profile_verified',
                    'is_onboarded',
                ),
            },
        ),
    )

    def get_inline_instances(self, request, obj=None):
        if obj is None:
            return []
        return super().get_inline_instances(request, obj)

    def save_model(self, request, obj, form, change):
        super().save_model(request, obj, form, change)
        if not change and isinstance(form, CustomUserCreationForm):
            form.save_profile(obj)


@admin.register(EmailVerification)
class EmailVerificationAdmin(admin.ModelAdmin):
    list_display = ('email', 'roll_number', 'purpose', 'is_verified', 'is_used', 'attempts', 'created_at', 'expires_at')
    list_filter = ('purpose', 'is_verified', 'is_used')
    search_fields = ('email', 'roll_number')
    readonly_fields = ('otp_hash', 'verification_token_hash')


@admin.register(DailyEmailQuota)
class DailyEmailQuotaAdmin(admin.ModelAdmin):
    list_display = ('date', 'sent_count', 'updated_at')
    readonly_fields = ('date', 'sent_count', 'updated_at')
