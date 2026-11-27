import os
from pathlib import Path
import dj_database_url
from django.core.exceptions import ImproperlyConfigured

# Build paths inside the project like this: BASE_DIR / 'subdir'.
BASE_DIR = Path(__file__).resolve().parent.parent

# Load .env variables natively (checks BASE_DIR / '.env' then root '.env')
for env_file in [BASE_DIR / '.env', BASE_DIR.parent / '.env']:
    if env_file.is_file():
        with open(env_file, 'r', encoding='utf-8') as f:
            for line in f:
                line = line.strip()
                if line and not line.startswith('#') and '=' in line:
                    key, val = line.split('=', 1)
                    key = key.strip()
                    val = val.strip().strip("'").strip('"')
                    os.environ.setdefault(key, val)

# SECURITY WARNING: don't run with debug turned on in production!
DEBUG = os.environ.get('DEBUG', 'True').lower() == 'true'

_DEV_DJANGO_SECRET = 'dev-only-gbuverse-django-secret-key-change-in-production-2026'
_DEV_JWT_SECRET = 'dev-only-gbuverse-jwt-hmac-sha256-key-at-least-32-bytes-2026'
_DEV_OTP_SECRET = 'dev-only-gbuverse-otp-hmac-sha256-key-at-least-32-bytes-2026'

SECRET_KEY = os.environ.get('SECRET_KEY') or os.environ.get('DJANGO_SECRET_KEY') or _DEV_DJANGO_SECRET
JWT_SECRET_KEY = os.environ.get('JWT_SECRET_KEY') or _DEV_JWT_SECRET
OTP_SECRET = os.environ.get('OTP_SECRET') or _DEV_OTP_SECRET

if not DEBUG:
    if not SECRET_KEY or SECRET_KEY == _DEV_DJANGO_SECRET or SECRET_KEY.startswith('django-insecure-') or len(SECRET_KEY) < 50:
        raise ImproperlyConfigured("In production (DEBUG=False), SECRET_KEY must be set to a secure random string (>= 50 chars).")
    if not JWT_SECRET_KEY or JWT_SECRET_KEY == _DEV_JWT_SECRET or len(JWT_SECRET_KEY.encode('utf-8')) < 32:
        raise ImproperlyConfigured("In production (DEBUG=False), JWT_SECRET_KEY must be set to a secure random string (>= 32 bytes).")
    if not OTP_SECRET or OTP_SECRET == _DEV_OTP_SECRET or len(OTP_SECRET.encode('utf-8')) < 32:
        raise ImproperlyConfigured("In production (DEBUG=False), OTP_SECRET must be set to a secure random string (>= 32 bytes).")

_default_hosts = 'localhost,127.0.0.1,[::1],testserver' if DEBUG else ''
ALLOWED_HOSTS = [h.strip() for h in os.environ.get('ALLOWED_HOSTS', _default_hosts).split(',') if h.strip()]
if not DEBUG and (not ALLOWED_HOSTS or '*' in ALLOWED_HOSTS):
    raise ImproperlyConfigured("In production (DEBUG=False), ALLOWED_HOSTS must list explicit hostnames (not '*').")

# Application definition
INSTALLED_APPS = [
    'daphne',
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',

    # Third-party
    'corsheaders',
    'rest_framework',
    'channels',

    # Domain Apps
    'accounts',
    'profiles',
    'posts',
    'communities',
    'events',
    'notices',
    'library',
    'marketplace',
    'campus',
    'notifications',
    'moderation',
    'messaging',
    'timetable',
]

MIDDLEWARE = [
    'corsheaders.middleware.CorsMiddleware',
    'django.middleware.security.SecurityMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

ROOT_URLCONF = 'gbu_social.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [BASE_DIR / 'templates'],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'gbu_social.wsgi.application'
ASGI_APPLICATION = 'gbu_social.asgi.application'

REDIS_URL = os.environ.get('REDIS_URL', '').strip()
if REDIS_URL:
    CHANNEL_LAYERS = {
        'default': {
            'BACKEND': 'channels_redis.core.RedisChannelLayer',
            'CONFIG': {'hosts': [REDIS_URL]},
        },
    }
else:
    CHANNEL_LAYERS = {
        'default': {
            'BACKEND': 'channels.layers.InMemoryChannelLayer',
        },
    }

# Database Configuration
# Supports PostgreSQL via DATABASE_URL or defaults to SQLite for local development
DATABASE_URL = os.environ.get('DATABASE_URL')
if DATABASE_URL:
    DATABASES = {
        'default': dj_database_url.parse(DATABASE_URL, conn_max_age=600)
    }
else:
    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.sqlite3',
            'NAME': BASE_DIR / 'db.sqlite3',
            'OPTIONS': {
                'timeout': 20,
            },
        }
    }

AUTH_USER_MODEL = 'accounts.User'

# Password validation
AUTH_PASSWORD_VALIDATORS = [
    {
        'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator',
        'OPTIONS': {'min_length': 6},
    },
    {
        'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator',
    },
]

# REST Framework Configuration
REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': [
        'accounts.authentication.JWTAuthentication',
    ],
    'DEFAULT_PERMISSION_CLASSES': [
        'rest_framework.permissions.IsAuthenticated',
    ],
    'DEFAULT_THROTTLE_CLASSES': [
        'rest_framework.throttling.AnonRateThrottle',
        'rest_framework.throttling.UserRateThrottle',
    ],
    'DEFAULT_THROTTLE_RATES': {
        'anon': os.environ.get('THROTTLE_ANON', '60/minute'),
        'user': os.environ.get('THROTTLE_USER', '300/minute'),
        'otp': os.environ.get('THROTTLE_OTP', '10/minute'),
        'password_reset': os.environ.get('THROTTLE_PASSWORD_RESET', '6/minute'),
        'login': os.environ.get('THROTTLE_LOGIN', '10/minute'),
        'message_send': os.environ.get('THROTTLE_MESSAGE_SEND', '60/minute'),
        'message_upload': os.environ.get('THROTTLE_MESSAGE_UPLOAD', '20/minute'),
        'timetable_read': os.environ.get('THROTTLE_TIMETABLE_READ', '120/minute'),
        'timetable_sync': os.environ.get('THROTTLE_TIMETABLE_SYNC', '10/minute'),
    },
    'DEFAULT_PAGINATION_CLASS': 'rest_framework.pagination.PageNumberPagination',
    'PAGE_SIZE': 20,
    'DEFAULT_RENDERER_CLASSES': (
        [
            'rest_framework.renderers.JSONRenderer',
            'rest_framework.renderers.BrowsableAPIRenderer',
        ]
        if DEBUG
        else [
            'rest_framework.renderers.JSONRenderer',
        ]
    ),
}

# CORS Configuration
CORS_ALLOW_ALL_ORIGINS = os.environ.get('CORS_ALLOW_ALL_ORIGINS', 'False').lower() == 'true'
CORS_ALLOWED_ORIGINS = [
    o.strip()
    for o in os.environ.get('CORS_ALLOWED_ORIGINS', 'http://localhost:5173,http://127.0.0.1:5173').split(',')
    if o.strip()
]
CORS_ALLOW_CREDENTIALS = os.environ.get('CORS_ALLOW_CREDENTIALS', 'False').lower() == 'true'
CORS_ALLOW_HEADERS = [
    'accept',
    'accept-encoding',
    'authorization',
    'content-type',
    'dnt',
    'origin',
    'user-agent',
    'x-csrftoken',
    'x-requested-with',
]

# Production Security Headers
if not DEBUG:
    SECURE_HSTS_SECONDS = int(os.environ.get('SECURE_HSTS_SECONDS', 31536000))
    SECURE_HSTS_INCLUDE_SUBDOMAINS = True
    SECURE_HSTS_PRELOAD = True
    SECURE_SSL_REDIRECT = os.environ.get('SECURE_SSL_REDIRECT', 'True').lower() == 'true'
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    SECURE_CONTENT_TYPE_NOSNIFF = True
    X_FRAME_OPTIONS = 'DENY'

# Internationalization
LANGUAGE_CODE = 'en-us'
TIME_ZONE = 'Asia/Kolkata'
USE_I18N = True
USE_TZ = True

# Static & Media Files
STATIC_URL = '/static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'
MEDIA_URL = '/media/'
MEDIA_ROOT = BASE_DIR / 'media'

DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

# University Domain Settings
ALLOWED_UNIVERSITY_DOMAINS = [
    'gbu.ac.in',
    'student.gbu.ac.in',
    'faculty.gbu.ac.in',
    'mygbu.in',
]
JWT_EXPIRATION_DAYS = int(os.environ.get('JWT_EXPIRATION_DAYS', 7))

# Brevo SMTP + Nodemailer & OTP Settings
SMTP_HOST = (os.environ.get('SMTP_HOST') or os.environ.get('EMAIL_HOST') or 'smtp-relay.brevo.com').strip()
SMTP_PORT = int(os.environ.get('SMTP_PORT') or os.environ.get('EMAIL_PORT') or 587)
SMTP_USER = (os.environ.get('SMTP_USER') or os.environ.get('EMAIL_HOST_USER') or '').strip()
SMTP_PASS = (os.environ.get('SMTP_PASS') or os.environ.get('EMAIL_HOST_PASSWORD') or '').strip()
EMAIL_FROM = (os.environ.get('EMAIL_FROM') or os.environ.get('DEFAULT_FROM_EMAIL') or SMTP_USER).strip()
EMAIL_FROM_NAME = (os.environ.get('EMAIL_FROM_NAME') or 'GBUverse').strip()
BREVO_DAILY_EMAIL_LIMIT = int(os.environ.get('BREVO_DAILY_EMAIL_LIMIT', 280))

# Legacy Django mail aliases (kept consistent with SMTP_* config)
_default_email_backend = (
    'django.core.mail.backends.smtp.EmailBackend'
    if SMTP_USER
    else 'django.core.mail.backends.console.EmailBackend'
)
EMAIL_BACKEND = os.environ.get('EMAIL_BACKEND', _default_email_backend)
EMAIL_HOST = SMTP_HOST
EMAIL_PORT = SMTP_PORT
EMAIL_USE_TLS = os.environ.get('EMAIL_USE_TLS', 'True').lower() == 'true'
EMAIL_HOST_USER = SMTP_USER
EMAIL_HOST_PASSWORD = SMTP_PASS
DEFAULT_FROM_EMAIL = EMAIL_FROM
SERVER_EMAIL = DEFAULT_FROM_EMAIL
