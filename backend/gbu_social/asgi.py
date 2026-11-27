"""
ASGI config for gbu_social project.

Exposes the ASGI callable for HTTP and WebSocket connections via Django Channels.
"""

import os

from django.core.asgi import get_asgi_application

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'gbu_social.settings')

django_asgi_app = get_asgi_application()

from channels.routing import ProtocolTypeRouter, URLRouter
from channels.security.websocket import AllowedHostsOriginValidator
from messaging.middleware import JWTWebSocketAuthMiddleware
from messaging.routing import websocket_urlpatterns

application = ProtocolTypeRouter({
    'http': django_asgi_app,
    'websocket': AllowedHostsOriginValidator(
        JWTWebSocketAuthMiddleware(
            URLRouter(websocket_urlpatterns)
        )
    ),
})
