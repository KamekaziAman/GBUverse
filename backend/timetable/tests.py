from unittest.mock import patch
from rest_framework import status
from rest_framework.test import APITestCase

from accounts.authentication import generate_jwt_token
from accounts.models import User
from profiles.models import Profile
from timetable.models import TimetableSection
from timetable.scraper import parse_faculty_load_page, parse_navigation_context, parse_timetable_page

SAMPLE_CATALOG_HTML = """
<nav>
  <div class="dropdown-menu" aria-labelledby="dropdown01">
    <a class="dropdown-item" href="?name=SOICT">SOICT</a>
    <a class="dropdown-item" href="?name=SOM">SOM</a>
  </div>
  <li class="nav-item"><a class="nav-link" href="?name=SOICT&dept=CSE&section=0">CSE</a></li>
  <li class="nav-item"><a class="nav-link" href="?name=SOICT&dept=IT&section=0">IT</a></li>
</nav>
<div class="navbar">
  <nav class="nav nav-underline">
    <a class="nav-link active" href="#">Timetables 2026-27 (Odd)</a>
    <li class="nav-item dropdown px-2">
      <a class="nav-link dropdown-toggle" href="#" data-toggle="dropdown">BCS</a>
      <div class="dropdown-menu">
        <a class="dropdown-item" href="?name=SOICT&dept=CSE&section=1282">BCS-III-A</a>
        <a class="dropdown-item" href="?name=SOICT&dept=CSE&section=1327">BCS-III-B</a>
      </div>
    </li>
  </nav>
</div>
"""

SAMPLE_SCHEDULE_HTML = """
<div class="navbar">
  <nav class="nav nav-underline">
    <a class="nav-link active" href="#">Timetables 2026-27 (Odd)</a>
  </nav>
</div>
<main>
  <h6 class="mb-0 font-weight-bold">B.Tech (CS) (BCS-III-A)</h6>
  <a href="http://mygbu.in/schd/print.php?name=SOICT&section=1282">PRINT</a>
  <table>
    <thead>
      <tr>
        <th>Day / Time</th>
        <th>I<br><small>(8:30-9:30)</small></th>
        <th>II<br><small>(9:30-10:30)</small></th>
        <th>III<br><small>(10:30-11:30)</small></th>
        <th>IV<br><small>(11:30-12:30)</small></th>
        <th>V<br><small>(12:30-1:30)</small></th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <th>Mon</th>
        <td class="lesson_cell"><div class="training training_type_none"></div></td>
        <td class="lesson_cell"><div class="training training_type_lecture">CS301(<a href="tindex.php?id=29">VK</a>)<br><a href="rindex.php?id=206">IL102</a></div></td>
        <td class="lesson_cell"><div class="training training_type_none"></div></td>
        <td class="lesson_cell"><div class="training training_type_lab">CS385(<a href="tindex.php?id=28">RBS</a>)<br><a href="rindex.php?id=209">IP102</a> G-1<br>CS381(<a href="tindex.php?id=3181">SP</a>)<br><a href="rindex.php?id=220">IP107</a> G-2</div></td>
        <td class="lesson_cell"><div class="training training_type_lab">CS385(<a href="tindex.php?id=28">RBS</a>)<br><a href="rindex.php?id=209">IP102</a> G-1<br>CS381(<a href="tindex.php?id=3181">SP</a>)<br><a href="rindex.php?id=220">IP107</a> G-2</div></td>
      </tr>
    </tbody>
  </table>
  <h6 class="font-weight-bold">Remarks</h6>
  <table>
    <thead><tr><th>Subject Code</th><th>Subject Name</th><th>L-T-P (Credit)</th><th>Faculty ABR</th><th>Faculty Assigned</th><th>Faculty Load in Hours</th></tr></thead>
    <tbody>
      <tr><td>CS301</td><td>Computer Networks</td><td>3</td><td>VK</td><td>Vimlesh Kumar</td><td>3.0</td></tr>
      <tr><td>CS385</td><td>Python Programming Lab</td><td>4</td><td>RBS</td><td>R.B. Singh</td><td>4.0</td></tr>
      <tr><td>CS381</td><td>Computer Networks Lab</td><td>4</td><td>SP</td><td>Shreya Pandey</td><td>4.0</td></tr>
    </tbody>
  </table>
</main>
"""

SAMPLE_FACULTY_HTML = """
<table>
  <tr><th>ID</th><th>Name</th><th>School</th><th>Dept</th><th>Load</th><th>Periods</th><th>Subjects</th></tr>
  <tr><td>29</td><td>Vimlesh Kumar</td><td>SOICT</td><td>CSE</td><td>18</td><td>14</td><td>4</td></tr>
</table>
"""


class TimetableAPITests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username='235ucd010',
            email='235ucd010@gbu.ac.in',
            password='password123',
            is_email_verified=True,
        )
        self.profile = Profile.objects.create(user=self.user, display_name='Aman Rai', department='CSE', school='School of ICT')
        self.token = generate_jwt_token(self.user)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.token}')

    def test_scraper_parses_nav_schedule_remarks_and_faculty(self):
        nav = parse_navigation_context(SAMPLE_CATALOG_HTML)
        self.assertEqual(nav['schools'], ['SOICT', 'SOM'])
        self.assertEqual(nav['branches'], ['CSE', 'IT'])
        self.assertEqual(nav['programmes'][0]['code'], 'BCS')
        self.assertEqual([s['section_id'] for s in nav['programmes'][0]['sections']], ['1282', '1327'])

        parsed = parse_timetable_page(SAMPLE_SCHEDULE_HTML, source_url='https://mygbu.in/schd/?name=SOICT&dept=CSE&section=1282')
        self.assertEqual(parsed['display_title'], 'B.Tech (CS) (BCS-III-A)')
        self.assertEqual(parsed['print_url'], 'https://mygbu.in/schd/print.php?name=SOICT&section=1282')
        self.assertEqual(len(parsed['time_slots']), 5)
        self.assertEqual(parsed['time_slots'][4]['start_time'], '12:30')
        self.assertEqual(parsed['time_slots'][4]['end_time'], '13:30')

        mon = parsed['days'][0]
        self.assertEqual(mon['day'], 'Mon')
        # Consecutive identical lab blocks (IV and V) merged cleanly into one 2-hour block (no duplicate)
        self.assertEqual(len(mon['blocks']), 2)
        self.assertEqual(mon['blocks'][0]['entries'][0]['subject_name'], 'Computer Networks')
        self.assertEqual(mon['blocks'][0]['entries'][0]['faculty_name'], 'Vimlesh Kumar')
        self.assertEqual(mon['blocks'][1]['start_time'], '11:30')
        self.assertEqual(mon['blocks'][1]['end_time'], '13:30')
        self.assertEqual(mon['blocks'][1]['span'], 2)
        self.assertEqual(len(mon['blocks'][1]['entries']), 2)
        # Slot III (index 2) between classes is marked as free period
        self.assertTrue(mon['slots'][2]['is_free_period'])

        fac = parse_faculty_load_page(SAMPLE_FACULTY_HTML)
        self.assertEqual(len(fac), 1)
        self.assertEqual(fac[0]['name'], 'Vimlesh Kumar')

    @patch('timetable.services.fetch_portal_html')
    def test_api_endpoints_fallback_retention_preferences_and_ics_export(self, mock_fetch):
        mock_fetch.side_effect = [
            SAMPLE_CATALOG_HTML,   # schools
            SAMPLE_CATALOG_HTML,   # branches
            SAMPLE_CATALOG_HTML,   # programmes/sections
            SAMPLE_SCHEDULE_HTML,  # schedule
            SAMPLE_FACULTY_HTML,   # faculty load
        ]

        r_schools = self.client.get('/api/timetable/schools/')
        self.assertEqual(r_schools.status_code, status.HTTP_200_OK)
        self.assertEqual([s['code'] for s in r_schools.data['schools']], ['SOICT', 'SOM'])

        r_branches = self.client.get('/api/timetable/branches/?school=SOICT')
        self.assertEqual(r_branches.status_code, status.HTTP_200_OK)
        self.assertEqual([b['code'] for b in r_branches.data['branches']], ['CSE', 'IT'])

        r_progs = self.client.get('/api/timetable/programmes/?school=SOICT&dept=CSE')
        self.assertEqual(r_progs.status_code, status.HTTP_200_OK)
        self.assertEqual(r_progs.data['programmes'][0]['code'], 'BCS')

        r_sched = self.client.get('/api/timetable/schedule/?school=SOICT&dept=CSE&section=1282')
        self.assertEqual(r_sched.status_code, status.HTTP_200_OK)
        self.assertEqual(r_sched.data['display_title'], 'B.Tech (CS) (BCS-III-A)')
        self.assertFalse(r_sched.data['stale'])

        r_fac = self.client.get('/api/timetable/faculty/?school=SOICT&dept=CSE')
        self.assertEqual(r_fac.status_code, status.HTTP_200_OK)
        self.assertEqual(r_fac.data['faculty'][0]['name'], 'Vimlesh Kumar')

        # Save preference & check today dashboard
        r_pref = self.client.patch(
            '/api/timetable/preference/',
            {
                'school': 'SOICT',
                'department': 'CSE',
                'programme': 'BCS',
                'section_id': '1282',
                'section_label': 'BCS-III-A',
                'reminders_enabled': True,
            },
            format='json',
        )
        self.assertEqual(r_pref.status_code, status.HTTP_200_OK)
        self.assertTrue(r_pref.data['reminders_enabled'])

        r_today = self.client.get('/api/timetable/today/')
        self.assertEqual(r_today.status_code, status.HTTP_200_OK)
        self.assertTrue(r_today.data['has_saved_timetable'])
        self.assertEqual(r_today.data['section_id'], '1282')

        # ICS calendar export
        r_ics = self.client.get('/api/timetable/export.ics')
        self.assertEqual(r_ics.status_code, status.HTTP_200_OK)
        self.assertIn('BEGIN:VCALENDAR', r_ics.content.decode('utf-8'))
        self.assertIn('RRULE:FREQ=WEEKLY;BYDAY=MO', r_ics.content.decode('utf-8'))

        # Simulate upstream outage during manual sync -> retains last cached timetable
        TimetableSection.objects.filter(section_id='1282').update(last_synced_at=None)
        mock_fetch.side_effect = TimeoutError('Upstream timed out')
        r_stale = self.client.get('/api/timetable/schedule/?school=SOICT&dept=CSE&section=1282')
        self.assertEqual(r_stale.status_code, status.HTTP_200_OK)
        self.assertTrue(r_stale.data['stale'])
        self.assertEqual(r_stale.data['display_title'], 'B.Tech (CS) (BCS-III-A)')

