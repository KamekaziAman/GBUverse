from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework import status
from rest_framework.test import APITestCase

from accounts.authentication import generate_jwt_token
from accounts.models import User
from communities.models import Community, CommunityMember
from notifications.models import Notification
from posts.models import Post


class CommunitiesAndCrossCuttingSecurityTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.user = User.objects.create_user(username='u1', email='u1@gbu.ac.in', password='password123', is_email_verified=True)
        self.user2 = User.objects.create_user(username='u2', email='u2@gbu.ac.in', password='password123', is_email_verified=True)
        self.user3 = User.objects.create_user(username='u3', email='u3@gbu.ac.in', password='password123', is_email_verified=True)
        self.token1 = generate_jwt_token(self.user)
        self.token2 = generate_jwt_token(self.user2)
        self.token3 = generate_jwt_token(self.user3)

    def test_protected_endpoints_reject_unauthenticated_and_cors_rejects_evil_origin(self):
        for path in [
            '/api/communities/',
            '/api/communities/suggested/',
            '/api/events/',
            '/api/notices/',
            '/api/campus/',
            '/api/search/?q=CSE',
            '/api/recommendations/',
        ]:
            self.assertEqual(self.client.get(path).status_code, status.HTTP_401_UNAUTHORIZED, f"Expected 401 for {path}")

        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.token1}')
        res = self.client.get('/api/communities/', HTTP_ORIGIN='http://evil.example.com')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertNotIn('Access-Control-Allow-Origin', res.headers)

        res_ok = self.client.get('/api/communities/', HTTP_ORIGIN='http://localhost:5173')
        self.assertEqual(res_ok.headers.get('Access-Control-Allow-Origin'), 'http://localhost:5173')

    def test_community_crud_join_leave_private_approval_and_ownership_transfer(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.token1}')
        create_res = self.client.post(
            '/api/communities/',
            {
                'name': 'AI Builders GBU',
                'description': 'Deep learning and campus AI projects',
                'category': 'tech',
                'privacy': 'private',
                'tags': ['AI', 'PyTorch'],
                'rules': ['Be respectful', 'No spam'],
            },
            format='json',
        )
        self.assertEqual(create_res.status_code, status.HTTP_201_CREATED)
        cid = create_res.data['id']
        self.assertEqual(create_res.data['my_role'], 'owner')
        self.assertEqual(create_res.data['members_count'], 1)

        # Owner cannot leave without transferring ownership
        self.assertEqual(self.client.post(f'/api/communities/{cid}/join/').status_code, status.HTTP_400_BAD_REQUEST)

        # User2 cannot view private posts before approval
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.token2}')
        self.assertEqual(self.client.get(f'/api/communities/{cid}/posts/').status_code, status.HTTP_403_FORBIDDEN)

        # User2 requests to join private community -> pending + notifies owner
        req_res = self.client.post(f'/api/communities/{cid}/join/')
        self.assertEqual(req_res.status_code, status.HTTP_200_OK)
        self.assertEqual(req_res.data['status'], 'pending')
        self.assertTrue(Notification.objects.filter(recipient=self.user, notification_type='community').exists())

        # Owner approves User2 and promotes to moderator
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.token1}')
        app_res = self.client.post(
            f'/api/communities/{cid}/members/{self.user2.id}/action/',
            {'action': 'approve'},
            format='json',
        )
        self.assertEqual(app_res.status_code, status.HTTP_200_OK)
        self.assertEqual(app_res.data['members_count'], 2)
        self.assertTrue(Notification.objects.filter(recipient=self.user2, title__icontains='Approved').exists())

        mod_res = self.client.post(
            f'/api/communities/{cid}/members/{self.user2.id}/action/',
            {'action': 'promote_moderator'},
            format='json',
        )
        self.assertEqual(mod_res.status_code, status.HTTP_200_OK)

        # User2 (moderator) cannot delete community or edit community settings
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.token2}')
        self.assertEqual(self.client.delete(f'/api/communities/{cid}/').status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.patch(f'/api/communities/{cid}/', {'name': 'Hijacked'}, format='json').status_code, status.HTTP_403_FORBIDDEN)

        # Owner transfers ownership to User2, then leaves cleanly
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.token1}')
        tr_res = self.client.post(f'/api/communities/{cid}/transfer-ownership/', {'username': 'u2'}, format='json')
        self.assertEqual(tr_res.status_code, status.HTTP_200_OK)
        self.assertEqual(tr_res.data['owner_username'], 'u2')
        leave_res = self.client.post(f'/api/communities/{cid}/join/')
        self.assertEqual(leave_res.status_code, status.HTTP_200_OK)
        self.assertFalse(leave_res.data['joined'])

        # New owner can delete community
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.token2}')
        del_res = self.client.delete(f'/api/communities/{cid}/')
        self.assertEqual(del_res.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Community.objects.filter(pk=cid).exists())

    def test_community_posts_replies_mute_moderation_and_uploads(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.token1}')
        c_res = self.client.post(
            '/api/communities/',
            {'name': 'SOICT Notes', 'description': 'Study materials', 'category': 'academic', 'privacy': 'public'},
            format='json',
        )
        cid = c_res.data['id']

        # User2 joins and mutes notifications
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.token2}')
        self.assertEqual(self.client.post(f'/api/communities/{cid}/join/').status_code, status.HTTP_200_OK)
        mute_res = self.client.post(f'/api/communities/{cid}/mute/')
        self.assertTrue(mute_res.data['is_muted'])

        # User3 is NOT a member -> cannot post
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.token3}')
        self.assertEqual(
            self.client.post('/api/posts/', {'content': 'Outsider post', 'community': cid}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # User1 invites User3 -> User3 accepts
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.token1}')
        inv_res = self.client.post(f'/api/communities/{cid}/invite/', {'identifier': 'u3'}, format='json')
        self.assertEqual(inv_res.status_code, status.HTTP_201_CREATED)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.token3}')
        acc_res = self.client.post(f'/api/communities/{cid}/invite/respond/', {'decision': 'accept'}, format='json')
        self.assertTrue(acc_res.data['joined'])

        # File upload validation & success
        bad_file = SimpleUploadedFile('malware.exe', b'MZ...', content_type='application/octet-stream')
        self.assertEqual(
            self.client.post('/api/communities/upload/', {'file': bad_file, 'kind': 'image'}).status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        pdf_file = SimpleUploadedFile('syllabus.pdf', b'%PDF-1.4 sample', content_type='application/pdf')
        up_res = self.client.post('/api/communities/upload/', {'file': pdf_file, 'kind': 'document'})
        self.assertEqual(up_res.status_code, status.HTTP_201_CREATED)

        # User1 posts with document + pins -> User3 notified, User2 (muted) NOT notified
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.token1}')
        post_res = self.client.post(
            '/api/posts/',
            {
                'content': 'Welcome to SOICT Notes!',
                'community': cid,
                'attachments': [up_res.data],
                'is_pinned': True,
            },
            format='json',
        )
        self.assertEqual(post_res.status_code, status.HTTP_201_CREATED)
        pid = post_res.data['id']
        self.assertTrue(post_res.data['is_pinned'])
        self.assertTrue(Notification.objects.filter(recipient=self.user3, title__icontains='Announcement').exists())
        self.assertFalse(Notification.objects.filter(recipient=self.user2, title__icontains='Announcement').exists())

        # Comment + nested reply
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.token3}')
        c1 = self.client.post(f'/api/posts/{pid}/comments/', {'content': 'Thanks!'}, format='json')
        self.assertEqual(c1.status_code, status.HTTP_201_CREATED)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.token1}')
        r1 = self.client.post(f'/api/posts/{pid}/comments/', {'content': 'You are welcome!', 'parent': c1.data['id']}, format='json')
        self.assertEqual(r1.status_code, status.HTTP_201_CREATED)
        comments_get = self.client.get(f'/api/posts/{pid}/comments/')
        self.assertEqual(len(comments_get.data[0]['replies']), 1)

        # Report post + owner resolves & deletes post + moderation log recorded
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.token3}')
        rep_res = self.client.post('/api/moderation/report/', {'content_type': 'post', 'target_id': pid, 'reason': 'spam'}, format='json')
        self.assertEqual(rep_res.status_code, status.HTTP_201_CREATED)
        report_id = rep_res.data['report_id']

        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.token1}')
        mod_queue = self.client.get(f'/api/communities/{cid}/moderation/')
        self.assertEqual(mod_queue.status_code, status.HTTP_200_OK)
        self.assertEqual(len(mod_queue.data['reports']), 1)

        resolve_res = self.client.post(
            f'/api/communities/{cid}/moderation/reports/{report_id}/',
            {'action': 'resolve_delete'},
            format='json',
        )
        self.assertEqual(resolve_res.status_code, status.HTTP_200_OK)
        self.assertFalse(Post.objects.filter(pk=pid).exists())
