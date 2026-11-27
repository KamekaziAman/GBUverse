from datetime import timedelta

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient

from accounts.authentication import generate_jwt_token
from notifications.models import Notification
from profiles.models import Profile
from .models import Event, EventRegistration, EventReminder

User = get_user_model()


class EventsHubAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.now = timezone.now()

        self.student = User.objects.create_user(
            username='student.one',
            email='student.one@student.gbu.ac.in',
            role='student',
            roll_number='23/BCSE/001',
            is_email_verified=True,
        )
        self.student.set_password('pass1234')
        self.student.save()
        Profile.objects.create(user=self.student, display_name='Student One', department='CSE', is_onboarded=True)

        self.club_admin = User.objects.create_user(
            username='club.lead',
            email='club.lead@gbu.ac.in',
            role='club_admin',
            roll_number='22/BCSE/099',
            is_email_verified=True,
        )
        self.club_admin.set_password('pass1234')
        self.club_admin.save()
        Profile.objects.create(user=self.club_admin, display_name='Club Lead', department='CSE', is_onboarded=True)

        self.other_faculty = User.objects.create_user(
            username='faculty.two',
            email='faculty.two@faculty.gbu.ac.in',
            role='faculty',
            roll_number='FAC/002',
            is_email_verified=True,
        )
        self.other_faculty.set_password('pass1234')
        self.other_faculty.save()
        Profile.objects.create(user=self.other_faculty, display_name='Dr. Faculty', department='IT', is_onboarded=True)

        self.admin = User.objects.create_user(
            username='campus.admin',
            email='admin@gbu.ac.in',
            role='admin',
            is_staff=True,
            is_superuser=True,
            is_email_verified=True,
        )
        self.admin.set_password('pass1234')
        self.admin.save()

        self.upcoming_event = Event.objects.create(
            title='GBU Smart Campus Hackathon',
            slug='gbu-smart-campus-hackathon',
            category='hackathon',
            short_desc='24H Coding Sprint',
            description='Build innovative campus tools.',
            banner_image='https://images.unsplash.com/photo-1504384308090-c894fdcc538d?w=800',
            start_date=self.now + timedelta(days=3),
            end_date=self.now + timedelta(days=4),
            location='Academic Block A',
            organizer='GBU Coding Club',
            created_by=self.club_admin,
            max_spots=2,
            attendees_count=0,
            registration_open=True,
            is_featured_campus=True,
            tags=['Hackathon', 'AI'],
        )

        self.past_event = Event.objects.create(
            title='Inter-School Cricket Cup',
            slug='inter-school-cricket-cup',
            category='sports',
            short_desc='Annual Cricket Finals',
            description='Championship match at GBU Stadium.',
            banner_image='https://images.unsplash.com/photo-1461896836934-ffe607ba8211?w=800',
            start_date=self.now - timedelta(days=5),
            end_date=self.now - timedelta(days=4),
            location='GBU Sports Stadium',
            organizer='Sports Council',
            created_by=self.other_faculty,
            max_spots=100,
            attendees_count=85,
            registration_open=False,
            is_featured_campus=False,
        )

    def _auth(self, user):
        token = generate_jwt_token(user)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')

    def test_tabs_category_and_search_filtering(self):
        self._auth(self.student)

        res = self.client.get('/api/events/?tab=upcoming&category=hackathon&search=Smart')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res.data['events']), 1)
        self.assertEqual(res.data['events'][0]['slug'], self.upcoming_event.slug)
        self.assertEqual(res.data['counts']['upcoming'], 1)
        self.assertEqual(res.data['counts']['past'], 1)
        self.assertFalse(res.data['permissions']['can_create_event'])

        past_res = self.client.get('/api/events/?tab=past&category=sports')
        self.assertEqual(past_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(past_res.data['events']), 1)
        self.assertEqual(past_res.data['events'][0]['id'], self.past_event.id)

    def test_organizer_permissions_for_create_edit_delete(self):
        # Student cannot create
        self._auth(self.student)
        payload = {
            'title': 'Unauthorized Event',
            'category': 'workshop',
            'short_desc': 'Test',
            'description': 'Should fail',
            'start_date': (self.now + timedelta(days=2)).isoformat(),
            'location': 'Room 101',
            'organizer': 'Student',
            'max_spots': 50,
        }
        res = self.client.post('/api/events/', payload, format='json')
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

        # Club admin can create
        self._auth(self.club_admin)
        payload['title'] = 'Robotics Workshop 2026'
        create_res = self.client.post('/api/events/', payload, format='json')
        self.assertEqual(create_res.status_code, status.HTTP_201_CREATED)
        created_slug = create_res.data['slug']

        # Other faculty cannot edit club_admin's event
        self._auth(self.other_faculty)
        edit_forbidden = self.client.patch(f'/api/events/{created_slug}/', {'title': 'Hacked'}, format='json')
        self.assertEqual(edit_forbidden.status_code, status.HTTP_403_FORBIDDEN)

        # Creator can edit
        self._auth(self.club_admin)
        edit_ok = self.client.patch(f'/api/events/{created_slug}/', {'max_spots': 75}, format='json')
        self.assertEqual(edit_ok.status_code, status.HTTP_200_OK)
        self.assertEqual(edit_ok.data['max_spots'], 75)

        # Admin can delete any event
        self._auth(self.admin)
        del_res = self.client.delete(f'/api/events/{created_slug}/')
        self.assertEqual(del_res.status_code, status.HTTP_200_OK)
        self.assertFalse(Event.objects.filter(slug=created_slug).exists())

    def test_registration_capacity_limit_and_cancellation(self):
        # Register student 1
        self._auth(self.student)
        reg1 = self.client.post(f'/api/events/{self.upcoming_event.slug}/register/', {'note': 'Team Alpha'}, format='json')
        self.assertEqual(reg1.status_code, status.HTTP_201_CREATED)
        self.assertTrue(reg1.data['registered'])
        self.assertEqual(reg1.data['attendees_count'], 1)
        self.assertEqual(reg1.data['spots_remaining'], 1)
        self.assertTrue(reg1.data['qr_payload'].startswith('GBUVERSE-PASS|'))

        # Register faculty user (fills max_spots=2)
        self._auth(self.other_faculty)
        reg2 = self.client.post(f'/api/events/{self.upcoming_event.id}/register/', {}, format='json')
        self.assertEqual(reg2.status_code, status.HTTP_201_CREATED)
        self.assertEqual(reg2.data['attendees_count'], 2)

        # 3rd user should be rejected because capacity is full
        self._auth(self.club_admin)
        reg3 = self.client.post(f'/api/events/{self.upcoming_event.id}/register/', {}, format='json')
        self.assertEqual(reg3.status_code, status.HTTP_400_BAD_REQUEST)

        # Student appears in My Events tab
        self._auth(self.student)
        my_res = self.client.get('/api/events/?tab=my')
        self.assertEqual(my_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(my_res.data['events']), 1)

        # Cancel student registration
        cancel_res = self.client.delete(f'/api/events/{self.upcoming_event.slug}/register/')
        self.assertEqual(cancel_res.status_code, status.HTTP_200_OK)
        self.assertFalse(cancel_res.data['registered'])
        self.assertEqual(cancel_res.data['attendees_count'], 1)

        # Cannot register for past event
        past_reg = self.client.post(f'/api/events/{self.past_event.id}/register/', {}, format='json')
        self.assertEqual(past_reg.status_code, status.HTTP_400_BAD_REQUEST)

    def test_organizer_manage_registrations_qr_checkin_and_notify(self):
        self._auth(self.student)
        reg_res = self.client.post(f'/api/events/{self.upcoming_event.id}/register/', {}, format='json')
        ticket_code = reg_res.data['ticket_code']
        qr_payload = reg_res.data['qr_payload']

        # Student cannot view registrations list
        forbidden = self.client.get(f'/api/events/{self.upcoming_event.id}/registrations/')
        self.assertEqual(forbidden.status_code, status.HTTP_403_FORBIDDEN)

        # Organizer views registrations
        self._auth(self.club_admin)
        list_res = self.client.get(f'/api/events/{self.upcoming_event.id}/registrations/')
        self.assertEqual(list_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(list_res.data['registrations']), 1)
        reg_id = list_res.data['registrations'][0]['id']

        # Organizer verifies QR payload
        verify_res = self.client.post(
            f'/api/events/{self.upcoming_event.id}/verify-pass/',
            {'code': qr_payload},
            format='json',
        )
        self.assertEqual(verify_res.status_code, status.HTTP_200_OK)
        self.assertTrue(verify_res.data['valid'])
        self.assertEqual(verify_res.data['registration']['status'], EventRegistration.STATUS_CHECKED_IN)
        self.assertEqual(verify_res.data['registration']['ticket_code'], ticket_code)

        # Organizer sends reminder to attendees
        notify_res = self.client.post(
            f'/api/events/{self.upcoming_event.id}/notify-attendees/',
            {'message': 'Bring your laptops and college ID!'},
            format='json',
        )
        self.assertEqual(notify_res.status_code, status.HTTP_200_OK)
        self.assertEqual(notify_res.data['sent_count'], 1)
        self.assertTrue(
            Notification.objects.filter(recipient=self.student, message='Bring your laptops and college ID!').exists()
        )

        # Organizer removes participant
        rem_res = self.client.delete(f'/api/events/{self.upcoming_event.id}/registrations/{reg_id}/')
        self.assertEqual(rem_res.status_code, status.HTTP_200_OK)
        self.assertEqual(rem_res.data['attendees_count'], 0)

    def test_event_reminder_dispatch_and_ics_download(self):
        soon_event = Event.objects.create(
            title='UI/UX Design Competition',
            slug='ui-ux-design-competition',
            category='competition',
            short_desc='Design Sprint',
            description='2-hour UI challenge',
            start_date=self.now + timedelta(minutes=30),
            end_date=self.now + timedelta(hours=3),
            location='Design Lab',
            organizer='Design Circle',
            created_by=self.club_admin,
            max_spots=60,
        )

        self._auth(self.student)
        # Set reminder 60 minutes before -> already due since event starts in 30m!
        rem_res = self.client.post(
            f'/api/events/{soon_event.slug}/reminder/',
            {'remind_before_minutes': 60},
            format='json',
        )
        self.assertEqual(rem_res.status_code, status.HTTP_200_OK)
        self.assertTrue(rem_res.data['dispatched_now'])
        self.assertTrue(
            Notification.objects.filter(recipient=self.student, title__icontains=soon_event.title).exists()
        )
        reminder_obj = EventReminder.objects.get(event=soon_event, user=self.student)
        self.assertIsNotNone(reminder_obj.notified_at)

        # Remove reminder
        del_rem = self.client.delete(f'/api/events/{soon_event.slug}/reminder/')
        self.assertEqual(del_rem.status_code, status.HTTP_200_OK)
        self.assertFalse(EventReminder.objects.filter(event=soon_event, user=self.student).exists())

        # Download .ics calendar file
        ics_res = self.client.get(f'/api/events/{soon_event.slug}/calendar.ics')
        self.assertEqual(ics_res.status_code, status.HTTP_200_OK)
        self.assertIn('text/calendar', ics_res['Content-Type'])
        body = ics_res.content.decode('utf-8')
        self.assertIn('BEGIN:VCALENDAR', body)
        self.assertIn('SUMMARY:UI/UX Design Competition', body)
