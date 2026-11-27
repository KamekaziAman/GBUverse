from django.core.cache import cache
from rest_framework import status
from rest_framework.test import APITestCase

from accounts.authentication import generate_jwt_token
from accounts.models import User


class LibrarySecurityTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.user = User.objects.create_user(username='student1', email='s1@gbu.ac.in', password='password123', is_email_verified=True)

    def test_library_requires_auth_and_rejects_unsafe_file_url(self):
        self.assertEqual(self.client.get('/api/library/').status_code, status.HTTP_401_UNAUTHORIZED)

        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {generate_jwt_token(self.user)}')
        res_bad = self.client.post(
            '/api/library/',
            {'title': 'Bad', 'description': 'XSS', 'file_url': 'javascript:alert(1)'},
            format='json',
        )
        self.assertEqual(res_bad.status_code, status.HTTP_400_BAD_REQUEST)

        res_ok = self.client.post(
            '/api/library/',
            {'title': 'Good', 'description': 'PDF', 'file_url': 'https://example.com/notes.pdf'},
            format='json',
        )
        self.assertEqual(res_ok.status_code, status.HTTP_201_CREATED)
