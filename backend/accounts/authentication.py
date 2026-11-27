import jwt
from datetime import datetime, timedelta, timezone
from django.conf import settings
from rest_framework import authentication, exceptions
from .models import User

def generate_jwt_token(user):
    exp_days = getattr(settings, 'JWT_EXPIRATION_DAYS', 7)
    payload = {
        'user_id': user.id,
        'email': user.email,
        'username': user.username,
        'role': user.role,
        'tv': getattr(user, 'token_version', 1),
        'exp': datetime.now(timezone.utc) + timedelta(days=exp_days),
        'iat': datetime.now(timezone.utc),
    }
    return jwt.encode(payload, settings.JWT_SECRET_KEY, algorithm='HS256')


class JWTAuthentication(authentication.BaseAuthentication):
    def authenticate_header(self, request):
        return 'Bearer realm="api"'

    def authenticate(self, request):
        auth_header = request.headers.get('Authorization')
        if not auth_header:
            return None

        parts = auth_header.split()
        if len(parts) != 2 or parts[0].lower() != 'bearer':
            return None

        token = parts[1]
        try:
            payload = jwt.decode(token, settings.JWT_SECRET_KEY, algorithms=['HS256'])
            user_id = payload.get('user_id')
            user = User.objects.get(pk=user_id, is_active=True, is_email_verified=True)
            if payload.get('tv') != user.token_version:
                return None
            return (user, token)
        except (jwt.ExpiredSignatureError, jwt.InvalidTokenError, User.DoesNotExist):
            return None
