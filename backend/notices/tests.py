from datetime import date, timedelta
from unittest.mock import patch

from django.core.cache import cache
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from accounts.authentication import generate_jwt_token
from accounts.models import User
from notices.models import Notice, NoticeSyncState
from notices.sync import sync_gbu_notices


class OfficialNoticesTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.user = User.objects.create_user(
            username='235UCD010',
            email='235ucd010@gbu.ac.in',
            password='password123',
            is_email_verified=True,
        )
        self.token = generate_jwt_token(self.user)

    def test_notices_endpoints_require_authentication(self):
        self.assertEqual(self.client.get('/api/notices/').status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(self.client.post('/api/notices/sync/').status_code, status.HTTP_401_UNAUTHORIZED)

    def test_sync_stores_authentic_notices_removes_mock_and_prevents_duplicates(self):
        # Legacy mock notice without external_key should be purged once official sync succeeds
        Notice.objects.create(title='Fake Mock Notice', summary='Fake', content='Fake')

        mock_payload = {
            'ok': True,
            'sourceUrl': 'https://www.gbu.ac.in/page/notices',
            'count': 4,
            'notices': [
                {
                    'title': 'Older Exam Notice',
                    'publishedDate': '2026-11-10',
                    'formattedDate': '10 Nov 2026',
                    'documentUrl': 'https://www.gbu.ac.in/Admissions/DownloadFile?nName=exam.pdf',
                    'category': 'examination',
                },
                {
                    'title': 'Latest Internship Notice',
                    'publishedDate': '2026-11-26',
                    'formattedDate': '26 Nov 2026',
                    'documentUrl': 'https://www.gbu.ac.in/Admissions/DownloadFile?nName=isl.pdf',
                    'category': 'academic',
                },
                {
                    'title': 'Latest Internship Notice',
                    'publishedDate': '2026-11-26',
                    'formattedDate': '26 Nov 2026',
                    'documentUrl': 'https://www.gbu.ac.in/Admissions/DownloadFile?nName=isl.pdf',
                    'category': 'academic',
                },
                {
                    'title': 'Scholarship Notice',
                    'publishedDate': '2026-11-23',
                    'formattedDate': '23 Nov 2026',
                    'documentUrl': 'https://www.gbu.ac.in/Admissions/DownloadFile?nName=sch.jpg',
                    'category': 'scholarship',
                },
                {
                    'title': 'NCC Office Order',
                    'publishedDate': '2026-11-23',
                    'formattedDate': '23 Nov 2026',
                    'documentUrl': 'https://www.gbu.ac.in/Admissions/DownloadFile?nName=ncc.pdf',
                    'category': 'academic',
                },
            ],
        }

        with patch('notices.sync.run_gbu_notices_scraper', return_value=mock_payload):
            self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.token}')
            res = self.client.get('/api/notices/?limit=3')

        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['total_count'], 4)
        self.assertEqual(len(res.data['notices']), 3)
        self.assertEqual(res.data['notices'][0]['title'], 'Latest Internship Notice')
        self.assertEqual(res.data['notices'][0]['formatted_date'], '26 Nov 2026')
        self.assertFalse(Notice.objects.filter(title='Fake Mock Notice').exists())
        self.assertEqual(Notice.objects.count(), 4)

        # Verify server-side pagination
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.token}')
        page1 = self.client.get('/api/notices/?page=1&page_size=2')
        self.assertEqual(page1.status_code, status.HTTP_200_OK)
        self.assertEqual(len(page1.data['notices']), 2)
        self.assertEqual(page1.data['pagination']['page'], 1)
        self.assertEqual(page1.data['pagination']['total_pages'], 2)
        self.assertTrue(page1.data['pagination']['has_next'])
        self.assertFalse(page1.data['pagination']['has_previous'])

        page2 = self.client.get('/api/notices/?page=2&page_size=2')
        self.assertEqual(page2.status_code, status.HTTP_200_OK)
        self.assertEqual(len(page2.data['notices']), 2)
        self.assertEqual(page2.data['pagination']['page'], 2)
        self.assertFalse(page2.data['pagination']['has_next'])
        self.assertTrue(page2.data['pagination']['has_previous'])

    def test_retains_previously_fetched_notices_when_official_site_unavailable(self):
        with patch(
            'notices.sync.run_gbu_notices_scraper',
            return_value={
                'ok': True,
                'sourceUrl': 'https://www.gbu.ac.in/page/notices',
                'count': 1,
                'notices': [
                    {
                        'title': 'Cached Official Notice',
                        'publishedDate': '2026-11-26',
                        'formattedDate': '26 Nov 2026',
                        'documentUrl': 'https://www.gbu.ac.in/Admissions/DownloadFile?nName=cached.pdf',
                        'category': 'general',
                    }
                ],
            },
        ):
            sync_gbu_notices(force=True)

        # Simulate 16 minutes passing and official site going down
        state = NoticeSyncState.objects.get(id=1)
        state.last_synced_at = timezone.now() - timedelta(minutes=16)
        state.save()
        cache.clear()

        with patch(
            'notices.sync.run_gbu_notices_scraper',
            return_value={'ok': False, 'error': 'Connection timed out'},
        ):
            self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.token}')
            res = self.client.get('/api/notices/')

        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res.data['notices']), 1)
        self.assertEqual(res.data['notices'][0]['title'], 'Cached Official Notice')
        self.assertEqual(res.data['sync']['status'], 'error')
        self.assertIn('timed out', res.data['sync']['error'])
