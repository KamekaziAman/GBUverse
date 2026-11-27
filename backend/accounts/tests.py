import json
import re
from datetime import timedelta
from unittest.mock import MagicMock, patch

from django.core import mail
from django.core.cache import cache
from django.test import override_settings
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from accounts.authentication import generate_jwt_token
from accounts.email_service import send_otp_via_brevo
from accounts.models import DailyEmailQuota, EmailVerification, User
from profiles.models import Profile


def _extract_otp_from_outbox(index=-1):
    body = mail.outbox[index].body
    match = re.search(r'\b(\d{6})\b', body)
    assert match, f"No 6-digit OTP found in email body: {body}"
    return match.group(1)


class AccountsBrevoOtpSecurityTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.admin = User.objects.create_user(
            username='admin',
            email='235ucd010@gbu.ac.in',
            role='admin',
            roll_number='235UCD010',
            is_staff=True,
            is_superuser=True,
            is_email_verified=True,
        )
        self.admin.set_password('kazi2004')
        self.admin.save()
        Profile.objects.create(user=self.admin, display_name='Admin User', is_onboarded=True)

        self.student = User.objects.create_user(
            username='jane.cooper',
            email='jane.cooper@student.gbu.ac.in',
            role='student',
            roll_number='23/BCSE/084',
            is_email_verified=True,
        )
        self.student.set_password('password123')
        self.student.save()
        Profile.objects.create(user=self.student, display_name='Jane Cooper', is_onboarded=True)

        self.unverified = User.objects.create_user(
            username='unverified.user',
            email='unverified@student.gbu.ac.in',
            role='student',
            roll_number='24/BCSE/099',
            is_email_verified=False,
        )
        self.unverified.set_password('password123')
        self.unverified.save()

    def test_step1_rejects_non_gbu_email(self):
        res = self.client.post('/api/auth/step1-email/', {'email': 'outsider@gmail.com'}, format='json')
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_otp_is_keyed_hashed_not_plaintext_and_5min_expiry(self):
        res = self.client.post('/api/auth/step1-email/', {'email': '245ucd001@gbu.ac.in'}, format='json')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertNotIn('otp_code', res.data)
        self.assertEqual(res.data['expires_in_minutes'], 5)
        self.assertEqual(res.data['cooldown_seconds'], 60)
        self.assertEqual(len(mail.outbox), 1)

        otp = _extract_otp_from_outbox()
        record = EmailVerification.objects.get(email='245ucd001@gbu.ac.in')
        self.assertEqual(len(record.otp_hash), 64)
        self.assertNotEqual(record.otp_hash, otp)
        self.assertTrue(record.verify_otp(otp))
        self.assertLessEqual(record.expires_at, timezone.now() + timedelta(minutes=5, seconds=5))

        # Changing OTP_SECRET invalidates hash comparison
        with override_settings(OTP_SECRET='different-secret-key-at-least-32-bytes-long'):
            self.assertFalse(record.verify_otp(otp))

    def test_resend_enforces_60_second_cooldown_and_domain_check(self):
        self.assertEqual(
            self.client.post('/api/auth/step2-resend-otp/', {'email': 'attacker@evil.com'}, format='json').status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        res1 = self.client.post('/api/auth/step1-email/', {'email': '245ucd002@gbu.ac.in'}, format='json')
        self.assertEqual(res1.status_code, status.HTTP_200_OK)

        # Immediate resend must be blocked by 60s cooldown
        res_cd = self.client.post('/api/auth/step2-resend-otp/', {'email': '245ucd002@gbu.ac.in'}, format='json')
        self.assertEqual(res_cd.status_code, status.HTTP_429_TOO_MANY_REQUESTS)
        self.assertGreater(res_cd.data['retry_after'], 0)

    def test_expired_otp_is_rejected(self):
        self.client.post('/api/auth/step1-email/', {'email': '245ucd003@gbu.ac.in'}, format='json')
        otp = _extract_otp_from_outbox()
        record = EmailVerification.objects.get(email='245ucd003@gbu.ac.in')
        record.expires_at = timezone.now() - timedelta(seconds=1)
        record.save(update_fields=['expires_at'])

        res = self.client.post(
            '/api/auth/step2-verify-otp/',
            {'email': '245ucd003@gbu.ac.in', 'otp_code': otp},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_step2_locks_otp_after_max_failed_attempts(self):
        self.client.post('/api/auth/step1-email/', {'email': '245ucd004@gbu.ac.in'}, format='json')
        otp = _extract_otp_from_outbox()

        for _ in range(EmailVerification.MAX_VERIFY_ATTEMPTS):
            res = self.client.post(
                '/api/auth/step2-verify-otp/',
                {'email': '245ucd004@gbu.ac.in', 'otp_code': '000000'},
                format='json',
            )
            self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

        # Real OTP rejected after 5 failed attempts
        res_real = self.client.post(
            '/api/auth/step2-verify-otp/',
            {'email': '245ucd004@gbu.ac.in', 'otp_code': otp},
            format='json',
        )
        self.assertEqual(res_real.status_code, status.HTTP_400_BAD_REQUEST)

    def test_single_use_otp_and_full_onboarding_flow(self):
        email = '245ucd005@gbu.ac.in'
        r1 = self.client.post('/api/auth/step1-email/', {'email': email}, format='json')
        self.assertEqual(r1.status_code, status.HTTP_200_OK)
        otp = _extract_otp_from_outbox()

        r2 = self.client.post('/api/auth/step2-verify-otp/', {'email': email, 'otp_code': otp}, format='json')
        self.assertEqual(r2.status_code, status.HTTP_200_OK)
        v_token = r2.data['verification_token']

        # Reusing the same OTP must fail
        r2_reuse = self.client.post('/api/auth/step2-verify-otp/', {'email': email, 'otp_code': otp}, format='json')
        self.assertEqual(r2_reuse.status_code, status.HTTP_400_BAD_REQUEST)

        # Weak password rejected
        r3_weak = self.client.post(
            '/api/auth/step3-create-password/',
            {'email': email, 'verification_token': v_token, 'password': 'password', 'password_confirm': 'password'},
            format='json',
        )
        self.assertEqual(r3_weak.status_code, status.HTTP_400_BAD_REQUEST)

        # Strong password creates user
        r3 = self.client.post(
            '/api/auth/step3-create-password/',
            {'email': email, 'verification_token': v_token, 'password': 'CampusPass#2026', 'password_confirm': 'CampusPass#2026'},
            format='json',
        )
        self.assertEqual(r3.status_code, status.HTTP_201_CREATED)
        jwt_token = r3.data['token']

        # Replay of verification_token rejected
        r3_replay = self.client.post(
            '/api/auth/step3-create-password/',
            {'email': email, 'verification_token': v_token, 'password': 'OtherPass#2026', 'password_confirm': 'OtherPass#2026'},
            format='json',
        )
        self.assertEqual(r3_replay.status_code, status.HTTP_400_BAD_REQUEST)

        # Step 4 requires auth and binds strictly to request.user
        self.assertEqual(
            self.client.post('/api/auth/step4-profile-setup/', {'full_name': 'Anon', 'course': 'B.Tech', 'batch': '2024-2028'}, format='json').status_code,
            status.HTTP_401_UNAUTHORIZED,
        )
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {jwt_token}')
        r4 = self.client.post(
            '/api/auth/step4-profile-setup/',
            {'full_name': 'New Student', 'course': 'B.Tech', 'batch': '2024-2028', 'email': '235ucd010@gbu.ac.in'},
            format='json',
        )
        self.assertEqual(r4.status_code, status.HTTP_200_OK)
        self.assertEqual(r4.data['user']['email'], email)

    def test_forgot_password_anti_enumeration_otp_reset_and_jwt_invalidation(self):
        # Non-existent email returns identical generic 200 without sending email
        r_unknown = self.client.post('/api/auth/forgot-password/', {'email': 'nobody999@gbu.ac.in'}, format='json')
        self.assertEqual(r_unknown.status_code, status.HTTP_200_OK)
        self.assertEqual(len(mail.outbox), 0)

        # Cooldown still applies for unknown email (anti-enumeration)
        r_unknown_cd = self.client.post('/api/auth/forgot-password/', {'email': 'nobody999@gbu.ac.in'}, format='json')
        self.assertEqual(r_unknown_cd.status_code, status.HTTP_429_TOO_MANY_REQUESTS)

        # Valid verified student requests password reset
        old_jwt = generate_jwt_token(self.student)
        r_req = self.client.post('/api/auth/forgot-password/', {'email': 'jane.cooper@student.gbu.ac.in'}, format='json')
        self.assertEqual(r_req.status_code, status.HTTP_200_OK)
        self.assertEqual(r_req.data['message'], r_unknown.data['message'])
        self.assertEqual(len(mail.outbox), 1)
        reset_otp = _extract_otp_from_outbox()

        # Verify reset OTP
        r_ver = self.client.post(
            '/api/auth/forgot-password/verify-otp/',
            {'email': 'jane.cooper@student.gbu.ac.in', 'otp_code': reset_otp},
            format='json',
        )
        self.assertEqual(r_ver.status_code, status.HTTP_200_OK)
        reset_token = r_ver.data['reset_token']

        # Reset password
        r_reset = self.client.post(
            '/api/auth/reset-password/',
            {
                'email': 'jane.cooper@student.gbu.ac.in',
                'reset_token': reset_token,
                'new_password': 'NewCampusPass#2026',
                'new_password_confirm': 'NewCampusPass#2026',
            },
            format='json',
        )
        self.assertEqual(r_reset.status_code, status.HTTP_200_OK)

        # Reset token cannot be reused
        r_reset_reuse = self.client.post(
            '/api/auth/reset-password/',
            {
                'email': 'jane.cooper@student.gbu.ac.in',
                'reset_token': reset_token,
                'new_password': 'AnotherPass#2026',
                'new_password_confirm': 'AnotherPass#2026',
            },
            format='json',
        )
        self.assertEqual(r_reset_reuse.status_code, status.HTTP_400_BAD_REQUEST)

        # Old JWT invalidated immediately (token_version incremented)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {old_jwt}')
        self.assertEqual(self.client.get('/api/auth/me/').status_code, status.HTTP_401_UNAUTHORIZED)

        # Old password fails; new password succeeds
        self.client.credentials()
        self.assertEqual(
            self.client.post('/api/auth/login/', {'email': 'jane.cooper@student.gbu.ac.in', 'password': 'password123'}, format='json').status_code,
            status.HTTP_401_UNAUTHORIZED,
        )
        self.assertEqual(
            self.client.post('/api/auth/login/', {'email': 'jane.cooper@student.gbu.ac.in', 'password': 'NewCampusPass#2026'}, format='json').status_code,
            status.HTTP_200_OK,
        )

    def test_unverified_account_cannot_login_or_access_protected_features(self):
        res_login = self.client.post(
            '/api/auth/login/',
            {'email': 'unverified@student.gbu.ac.in', 'password': 'password123'},
            format='json',
        )
        self.assertEqual(res_login.status_code, status.HTTP_403_FORBIDDEN)

        forged_or_stale_token = generate_jwt_token(self.unverified)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {forged_or_stale_token}')
        self.assertEqual(self.client.get('/api/posts/').status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(self.client.get('/api/profiles/me/').status_code, status.HTTP_401_UNAUTHORIZED)

    def test_brevo_daily_quota_protection_blocks_excess_emails(self):
        DailyEmailQuota.objects.create(date=timezone.localdate(), sent_count=280)
        with override_settings(BREVO_DAILY_EMAIL_LIMIT=280):
            res = self.client.post('/api/auth/step1-email/', {'email': '245ucd099@gbu.ac.in'}, format='json')
            self.assertEqual(res.status_code, status.HTTP_429_TOO_MANY_REQUESTS)
            self.assertEqual(res.data.get('code'), 'DAILY_QUOTA_EXCEEDED')
            self.assertEqual(len(mail.outbox), 0)

    def test_otp_ip_rate_limiting(self):
        hit_429 = False
        for i in range(15):
            res = self.client.post('/api/auth/step1-email/', {'email': f'245ucd1{i:02d}@gbu.ac.in'}, format='json')
            if res.status_code == status.HTTP_429_TOO_MANY_REQUESTS:
                hit_429 = True
                break
        self.assertTrue(hit_429)

    def test_nodemailer_bridge_handles_success_and_smtp_failure(self):
        with override_settings(
            EMAIL_BACKEND='django.core.mail.backends.smtp.EmailBackend',
            SMTP_HOST='smtp-relay.brevo.com',
            SMTP_PORT=587,
            SMTP_USER='brevo-login',
            SMTP_PASS='brevo-secret',
            EMAIL_FROM='verify@gbuverse.edu.in',
            EMAIL_FROM_NAME='GBUverse',
        ):
            mock_proc = MagicMock(returncode=0, stdout=json.dumps({'ok': True, 'messageId': '<brevo-1>'}), stderr='')
            with patch('accounts.email_service.subprocess.run', return_value=mock_proc) as run_mock:
                result = send_otp_via_brevo(
                    to_email='245ucd010@gbu.ac.in',
                    otp_code='123456',
                    purpose='registration',
                    roll_number='245UCD010',
                )
                self.assertTrue(result.ok)
                self.assertEqual(result.message_id, '<brevo-1>')
                self.assertEqual(DailyEmailQuota.get_today_count(), 1)
                passed_env = run_mock.call_args.kwargs['env']
                self.assertEqual(passed_env['SMTP_HOST'], 'smtp-relay.brevo.com')
                self.assertEqual(passed_env['SMTP_PORT'], '587')

            mock_fail = MagicMock(
                returncode=1,
                stdout=json.dumps({'ok': False, 'code': 'SMTP_QUOTA_EXCEEDED', 'error': 'Daily limit exceeded'}),
                stderr='',
            )
            with patch('accounts.email_service.subprocess.run', return_value=mock_fail):
                fail_res = send_otp_via_brevo(
                    to_email='245ucd011@gbu.ac.in',
                    otp_code='654321',
                    purpose='password_reset',
                )
                self.assertFalse(fail_res.ok)
                self.assertEqual(fail_res.code, 'SMTP_QUOTA_EXCEEDED')
                # Failed delivery must not increment quota
                self.assertEqual(DailyEmailQuota.get_today_count(), 1)

    def test_switch_persona_and_demo_users_security(self):
        self.assertEqual(self.client.post('/api/auth/switch-persona/', {'user_id': self.admin.id}, format='json').status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(self.client.get('/api/auth/demo-users/').status_code, status.HTTP_401_UNAUTHORIZED)

        student_token = generate_jwt_token(self.student)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {student_token}')
        with override_settings(DEBUG=True):
            self.assertEqual(self.client.post('/api/auth/switch-persona/', {'user_id': self.admin.id}, format='json').status_code, status.HTTP_403_FORBIDDEN)

        with override_settings(DEBUG=False):
            self.assertEqual(self.client.post('/api/auth/switch-persona/', {'user_id': self.student.id}, format='json').status_code, status.HTTP_403_FORBIDDEN)
            self.assertEqual(self.client.get('/api/auth/demo-users/').status_code, status.HTTP_403_FORBIDDEN)

    def test_login_by_email_and_roll_number_and_inactive_user(self):
        res_email = self.client.post('/api/auth/login/', {'email': 'jane.cooper@student.gbu.ac.in', 'password': 'password123'}, format='json')
        self.assertEqual(res_email.status_code, status.HTTP_200_OK)

        res_roll = self.client.post('/api/auth/login/', {'email': '23/BCSE/084', 'password': 'password123'}, format='json')
        self.assertEqual(res_roll.status_code, status.HTTP_200_OK)

        token = res_email.data['token']
        self.student.is_active = False
        self.student.save()
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')
        self.assertEqual(self.client.get('/api/auth/me/').status_code, status.HTTP_401_UNAUTHORIZED)

    def test_django_admin_add_user_creates_user_and_registration_profile(self):
        self.client.force_login(self.admin)
        get_res = self.client.get('/admin/accounts/user/add/')
        self.assertEqual(get_res.status_code, status.HTTP_200_OK)
        self.assertContains(get_res, 'Registration Profile Details')

        post_res = self.client.post(
            '/admin/accounts/user/add/',
            {
                'email': '245ucd099@gbu.ac.in',
                'username': '',
                'role': 'student',
                'roll_number': '',
                'is_email_verified': 'on',
                'password1': 'StrongPass@2026!',
                'password2': 'StrongPass@2026!',
                'full_name': 'Riya Verma',
                'bio': 'AI & Robotics enthusiast',
                'avatar': '',
                'school': 'School of ICT',
                'department': 'Computer Science & Engineering',
                'course': 'B.Tech',
                'branch': 'CSE',
                'specialization': 'AI & ML',
                'academic_year': '2nd Year',
                'batch': '2024–2028',
                'is_profile_verified': 'on',
                'is_onboarded': 'on',
            },
        )
        self.assertEqual(post_res.status_code, status.HTTP_302_FOUND)

        created_user = User.objects.get(email='245ucd099@gbu.ac.in')
        self.assertEqual(created_user.roll_number, '245UCD099')
        self.assertTrue(created_user.is_email_verified)
        self.assertEqual(created_user.profile.display_name, 'Riya Verma')
        self.assertEqual(created_user.profile.branch, 'CSE')
        self.assertEqual(created_user.profile.specialization, 'AI & ML')
        self.assertEqual(created_user.profile.batch, '2024–2028')
        self.assertTrue(created_user.profile.is_onboarded)
