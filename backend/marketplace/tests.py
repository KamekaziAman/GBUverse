from django.core.cache import cache
from rest_framework import status
from rest_framework.test import APITestCase

from accounts.authentication import generate_jwt_token
from accounts.models import User
from marketplace.models import MarketplaceItem
from profiles.models import Profile


class MarketplaceSecurityTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.seller = User.objects.create_user(username='seller', email='seller@gbu.ac.in', password='password123', is_email_verified=True)
        Profile.objects.create(user=self.seller, display_name='Seller', is_onboarded=True)
        self.buyer = User.objects.create_user(username='buyer', email='buyer@gbu.ac.in', password='password123', is_email_verified=True)
        Profile.objects.create(user=self.buyer, display_name='Buyer', is_onboarded=True)

        self.item = MarketplaceItem.objects.create(
            seller=self.seller, title='Cycle', category='cycles', price='3000.00', condition='good', description='Nice'
        )

    def test_marketplace_requires_auth(self):
        self.assertEqual(self.client.get('/api/marketplace/').status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(self.client.patch(f'/api/marketplace/{self.item.id}/', {'price': 1}, format='json').status_code, status.HTTP_401_UNAUTHORIZED)

    def test_invalid_max_price_returns_400_not_500(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {generate_jwt_token(self.buyer)}')
        self.assertEqual(self.client.get('/api/marketplace/?max_price=abc').status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(self.client.get('/api/marketplace/?max_price=-10').status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(self.client.get('/api/marketplace/?max_price=5000').status_code, status.HTTP_200_OK)

    def test_patch_and_delete_enforce_seller_ownership(self):
        # Non-seller cannot modify or delete
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {generate_jwt_token(self.buyer)}')
        self.assertEqual(self.client.patch(f'/api/marketplace/{self.item.id}/', {'price': 1}, format='json').status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.delete(f'/api/marketplace/{self.item.id}/').status_code, status.HTTP_403_FORBIDDEN)

        # Seller can update and delete
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {generate_jwt_token(self.seller)}')
        self.assertEqual(self.client.patch(f'/api/marketplace/{self.item.id}/', {'price': 2500}, format='json').status_code, status.HTTP_200_OK)
        self.assertEqual(self.client.delete(f'/api/marketplace/{self.item.id}/').status_code, status.HTTP_204_NO_CONTENT)
