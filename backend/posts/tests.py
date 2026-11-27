from django.core.cache import cache
from rest_framework import status
from rest_framework.test import APITestCase

from accounts.authentication import generate_jwt_token
from accounts.models import User
from posts.models import Post
from profiles.models import Profile


class PostSecurityAndFunctionalTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.author = User.objects.create_user(username='riya', email='riya@gbu.ac.in', password='password123', role='student', is_email_verified=True)
        Profile.objects.create(user=self.author, display_name='Riya', is_onboarded=True)
        self.other = User.objects.create_user(username='amit', email='amit@gbu.ac.in', password='password123', role='student', is_email_verified=True)
        Profile.objects.create(user=self.other, display_name='Amit', is_onboarded=True)
        self.mod = User.objects.create_user(username='mod', email='mod@gbu.ac.in', password='password123', role='moderator', is_email_verified=True)
        Profile.objects.create(user=self.mod, display_name='Mod', is_onboarded=True)

        self.post = Post.objects.create(author=self.author, content='Sunset #GBU #Campus', tags=['#GBU', '#Campus'])
        self.other_post = Post.objects.create(author=self.other, content='Other #GBUverse', tags=['#GBUverse'])

    def test_posts_require_authentication(self):
        self.assertEqual(self.client.get('/api/posts/').status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(self.client.post('/api/posts/', {'content': 'anon'}, format='json').status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(self.client.delete(f'/api/posts/{self.post.id}/').status_code, status.HTTP_401_UNAUTHORIZED)

    def test_posts_filter_by_tag_works_on_sqlite_without_500(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {generate_jwt_token(self.author)}')
        res = self.client.get('/api/posts/?tag=GBU')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res.data), 1)
        self.assertEqual(res.data[0]['id'], self.post.id)

    def test_create_empty_post_or_unsafe_media_rejected(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {generate_jwt_token(self.author)}')
        res_empty = self.client.post('/api/posts/', {'content': '   '}, format='json')
        self.assertEqual(res_empty.status_code, status.HTTP_400_BAD_REQUEST)

        res_xss = self.client.post('/api/posts/', {'content': 'bad', 'images': ['javascript:alert(1)']}, format='json')
        self.assertEqual(res_xss.status_code, status.HTTP_400_BAD_REQUEST)

    def test_delete_post_enforces_ownership_and_moderator_role(self):
        # Other student cannot delete Riya's post
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {generate_jwt_token(self.other)}')
        self.assertEqual(self.client.delete(f'/api/posts/{self.post.id}/').status_code, status.HTTP_403_FORBIDDEN)

        # Author can delete own post
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {generate_jwt_token(self.author)}')
        self.assertEqual(self.client.delete(f'/api/posts/{self.post.id}/').status_code, status.HTTP_204_NO_CONTENT)

        # Moderator can delete remaining post
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {generate_jwt_token(self.mod)}')
        self.assertEqual(self.client.delete(f'/api/posts/{self.other_post.id}/').status_code, status.HTTP_204_NO_CONTENT)

    def test_repost_toggle_and_profile_posts_listing(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {generate_jwt_token(self.other)}')

        # Repost Riya's post
        res_repost = self.client.post(f'/api/posts/{self.post.id}/repost/')
        self.assertEqual(res_repost.status_code, status.HTTP_200_OK)
        self.assertTrue(res_repost.data['reposted'])
        self.assertEqual(res_repost.data['shares_count'], 1)

        # Amit's profile posts should include both his own post and Riya's reposted post
        res_profile_posts = self.client.get(f'/api/posts/?author={self.other.username}')
        self.assertEqual(res_profile_posts.status_code, status.HTTP_200_OK)
        returned_ids = [p['id'] for p in res_profile_posts.data]
        self.assertIn(self.other_post.id, returned_ids)
        self.assertIn(self.post.id, returned_ids)
        reposted_item = next(p for p in res_profile_posts.data if p['id'] == self.post.id)
        self.assertTrue(reposted_item['is_reposted'])
        self.assertEqual(reposted_item['reposted_by']['username'], self.other.username)

        # Un-repost Riya's post
        res_unrepost = self.client.post(f'/api/posts/{self.post.id}/repost/')
        self.assertEqual(res_unrepost.status_code, status.HTTP_200_OK)
        self.assertFalse(res_unrepost.data['reposted'])
        self.assertEqual(res_unrepost.data['shares_count'], 0)

        res_after = self.client.get(f'/api/posts/?author={self.other.username}')
        self.assertEqual([p['id'] for p in res_after.data], [self.other_post.id])
