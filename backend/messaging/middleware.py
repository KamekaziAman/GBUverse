from urllib.parse import parse_qs
import jwt
from channels.db import database_sync_to_async
from django.conf import settings
from django.contrib.auth.models import AnonymousUser
from accounts.models import User


@database_sync_to_async
def _get_user_from_token(token):
    if not token:
        return AnonymousUser()
    try:
        payload = jwt.decode(token, settings.JWT_SECRET_KEY, algorithms=['HS256'])
        user_id = payload.get('user_id')
        user = User.objects.select_related('profile').get(
            pk=user_id,
            is_active=True,
            is_email_verified=True,
        )
        if payload.get('tv') != user.token_version:
            return AnonymousUser()
        return user
    except (jwt.ExpiredSignatureError, jwt.InvalidTokenError, User.DoesNotExist):
        return AnonymousUser()


class JWTWebSocketAuthMiddleware:
    """
    Authenticates WebSocket connections using the same HS256 JWT tokens
    as REST API requests (via ?token=<jwt> query param or Authorization header).
    """

    def __init__(self, inner):
        self.inner = inner

    async def __call__(self, scope, receive, send):
        token = None

        query_string = scope.get('query_string', b'').decode('utf-8', errors='ignore')
        params = parse_qs(query_string)
        if 'token' in params and params['token']:
            token = params['token'][0].strip()

        if not token:
            headers = dict(scope.get('headers', []))
            auth_header = headers.get(b'authorization', b'').decode('utf-8', errors='ignore')
            parts = auth_header.split()
            if len(parts) == 2 and parts[0].lower() == 'bearer':
                token = parts[1].strip()

        scope['user'] = await _get_user_from_token(token)
        return await self.inner(scope, receive, send)

