from django.core.cache import cache
from rest_framework import status
from rest_framework.test import APITestCase

from accounts.authentication import generate_jwt_token
from accounts.models import User


class ModerationSecurityTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.u1 = User.objects.create_user(username='u1', email='u1@gbu.ac.in', password='password123', is_email_verified=True)
        self.u2 = User.objects.create_user(username='u2', email='u2@gbu.ac.in', password='password123', is_email_verified=True)

    def test_moderation_requires_auth_and_prevents_self_block(self):
        self.assertEqual(self.client.post('/api/moderation/report/', {}, format='json').status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(self.client.post('/api/moderation/block/u2/').status_code, status.HTTP_401_UNAUTHORIZED)

        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {generate_jwt_token(self.u1)}')
        self.assertEqual(self.client.post('/api/moderation/block/u1/').status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(self.client.post('/api/moderation/block/u2/').status_code, status.HTTP_200_OK)
