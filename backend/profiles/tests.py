from django.core.cache import cache
from rest_framework import status
from rest_framework.test import APITestCase

from accounts.authentication import generate_jwt_token
from accounts.models import User
from profiles.models import Profile


class ProfileSecurityTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.user1 = User.objects.create_user(username='jane.cooper', email='jane@gbu.ac.in', password='password123', is_email_verified=True)
        self.profile1 = Profile.objects.create(user=self.user1, display_name='Jane', is_verified=False, followers_count=10)

        self.user2 = User.objects.create_user(username='amit.singh', email='amit@gbu.ac.in', password='password123', is_email_verified=True)
        self.profile2 = Profile.objects.create(user=self.user2, display_name='Amit', followers_count=5)

    def test_profile_endpoints_require_authentication(self):
        self.assertEqual(self.client.get('/api/profiles/me/').status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(self.client.patch('/api/profiles/me/', {'bio': 'hacked'}, format='json').status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(self.client.get('/api/profiles/suggested/').status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(self.client.post('/api/profiles/amit.singh/follow/').status_code, status.HTTP_401_UNAUTHORIZED)

    def test_profile_patch_prevents_idor_and_mass_assignment(self):
        token = generate_jwt_token(self.user1)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')

        # Cross-user PATCH forbidden
        res_idor = self.client.patch('/api/profiles/amit.singh/', {'bio': 'tampered'}, format='json')
        self.assertEqual(res_idor.status_code, status.HTTP_403_FORBIDDEN)

        # Mass assignment on protected fields ignored
        res_patch = self.client.patch(
            '/api/profiles/me/',
            {'bio': 'Updated bio', 'followers_count': 999999, 'is_verified': True, 'is_onboarded': True},
            format='json',
        )
        self.assertEqual(res_patch.status_code, status.HTTP_200_OK)
        self.profile1.refresh_from_db()
        self.assertEqual(self.profile1.bio, 'Updated bio')
        self.assertEqual(self.profile1.followers_count, 10)
        self.assertFalse(self.profile1.is_verified)

        # Dangerous avatar URL rejected
        res_bad_url = self.client.patch('/api/profiles/me/', {'avatar': 'javascript:alert(1)'}, format='json')
        self.assertEqual(res_bad_url.status_code, status.HTTP_400_BAD_REQUEST)

        # Valid image data URIs accepted for avatar and cover_image
        sample_png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII='
        res_media = self.client.patch(
            '/api/profiles/me/',
            {'avatar': sample_png, 'cover_image': sample_png},
            format='json',
        )
        self.assertEqual(res_media.status_code, status.HTTP_200_OK)
        self.profile1.refresh_from_db()
        self.assertEqual(self.profile1.avatar, sample_png)
        self.assertEqual(self.profile1.cover_image, sample_png)

    def test_follow_toggle_and_self_follow_rejected(self):
        token = generate_jwt_token(self.user1)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')

        self.assertEqual(self.client.post('/api/profiles/jane.cooper/follow/').status_code, status.HTTP_400_BAD_REQUEST)

        res = self.client.post('/api/profiles/amit.singh/follow/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertTrue(res.data['following'])
        self.assertEqual(res.data['followers_count'], 6)
        self.assertEqual(res.data['following_count'], 1)
        self.profile2.refresh_from_db()
        self.profile1.refresh_from_db()
        self.assertEqual(self.profile2.followers_count, 6)
        self.assertEqual(self.profile1.following_count, 1)

        # Followers / Following list endpoints
        followers_res = self.client.get('/api/profiles/amit.singh/followers/')
        self.assertEqual(followers_res.status_code, status.HTTP_200_OK)
        self.assertEqual([p['username'] for p in followers_res.data], ['jane.cooper'])

        following_res = self.client.get('/api/profiles/me/following/')
        self.assertEqual(following_res.status_code, status.HTTP_200_OK)
        self.assertEqual([p['username'] for p in following_res.data], ['amit.singh'])

        # Target user receives a follow notification and sees follows_me=True on follower's profile
        user2_token = generate_jwt_token(self.user2)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {user2_token}')
        jane_from_amit = self.client.get('/api/profiles/jane.cooper/')
        self.assertEqual(jane_from_amit.status_code, status.HTTP_200_OK)
        self.assertFalse(jane_from_amit.data['is_following'])
        self.assertTrue(jane_from_amit.data['follows_me'])

        notif_res = self.client.get('/api/notifications/')
        self.assertEqual(notif_res.status_code, status.HTTP_200_OK)
        self.assertEqual(notif_res.data['unread_count'], 1)
        self.assertEqual(notif_res.data['notifications'][0]['notification_type'], 'follow')
        self.assertEqual(notif_res.data['notifications'][0]['link_url'], '/profile/jane.cooper')
        self.assertIn('Jane', notif_res.data['notifications'][0]['message'])

        # Unfollow decrements both sides
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')
        unfollow_res = self.client.post('/api/profiles/amit.singh/follow/')
        self.assertEqual(unfollow_res.status_code, status.HTTP_200_OK)
        self.assertFalse(unfollow_res.data['following'])
        self.profile2.refresh_from_db()
        self.profile1.refresh_from_db()
        self.assertEqual(self.profile2.followers_count, 5)
        self.assertEqual(self.profile1.following_count, 0)

    def test_suggested_people_excludes_self_and_computes_mutual_followers(self):
        user3 = User.objects.create_user(username='riya.sharma', email='riya@gbu.ac.in', password='password123', is_email_verified=True)
        Profile.objects.create(user=user3, display_name='Riya Sharma')

        # user1 follows user3, and user3 follows user2 -> 1 mutual follower for user2 from user1's perspective
        token1 = generate_jwt_token(self.user1)
        token3 = generate_jwt_token(user3)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token1}')
        self.client.post('/api/profiles/riya.sharma/follow/')
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token3}')
        self.client.post('/api/profiles/amit.singh/follow/')

        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token1}')
        res = self.client.get('/api/profiles/suggested/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        usernames = [p['username'] for p in res.data]
        self.assertNotIn('jane.cooper', usernames)
        # user3 is already followed by user1, so user3 must not appear in People you may know
        self.assertNotIn('riya.sharma', usernames)
        amit_entry = next(p for p in res.data if p['username'] == 'amit.singh')
        self.assertEqual(amit_entry['mutual_followers_count'], 1)
