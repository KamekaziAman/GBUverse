from django.core.cache import cache
from rest_framework import status
from rest_framework.test import APITestCase

from accounts.authentication import generate_jwt_token
from accounts.models import User
from notifications.models import Notification


class NotificationSecurityTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.u1 = User.objects.create_user(username='u1', email='u1@gbu.ac.in', password='password123', is_email_verified=True)
        self.u2 = User.objects.create_user(username='u2', email='u2@gbu.ac.in', password='password123', is_email_verified=True)
        self.notif = Notification.objects.create(recipient=self.u1, title='Hello', message='World')

    def test_notifications_require_auth_and_prevent_idor(self):
        self.assertEqual(self.client.get('/api/notifications/').status_code, status.HTTP_401_UNAUTHORIZED)

        # u2 cannot mark u1's notification read
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {generate_jwt_token(self.u2)}')
        res_idor = self.client.post(f'/api/notifications/{self.notif.id}/read/')
        self.assertEqual(res_idor.status_code, status.HTTP_404_NOT_FOUND)

        # u1 can mark own notification read
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {generate_jwt_token(self.u1)}')
        res_ok = self.client.post(f'/api/notifications/{self.notif.id}/read/')
        self.assertEqual(res_ok.status_code, status.HTTP_200_OK)
