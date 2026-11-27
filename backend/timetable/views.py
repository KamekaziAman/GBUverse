from django.http import HttpResponse
from rest_framework import permissions, status, views
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle

from profiles.models import Profile
from .models import TimetableSection
from .services import (
    build_ics_calendar,
    get_or_sync_section_schedule,
    sync_branches_for_school,
    sync_faculty_load,
    sync_programmes_and_sections,
    sync_schools,
)


class SchoolsListView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'timetable_read'

    def get(self, request):
        schools, meta, stale = sync_schools()
        return Response({
            'schools': schools,
            'term_label': meta.term_label,
            'last_synced_at': meta.last_synced_at.isoformat() if meta.last_synced_at else None,
            'stale': stale,
            'source_url': meta.source_url,
        })


class BranchesListView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'timetable_read'

    def get(self, request):
        school = (request.query_params.get('school') or '').strip()
        if not school:
            return Response({'error': 'school query parameter is required.'}, status=status.HTTP_400_BAD_REQUEST)
        branches, school_obj, stale = sync_branches_for_school(school)
        return Response({
            'school': school.upper(),
            'branches': branches,
            'term_label': school_obj.term_label if school_obj else '',
            'last_synced_at': school_obj.last_synced_at.isoformat() if school_obj and school_obj.last_synced_at else None,
            'stale': stale,
        })


class ProgrammesSectionsView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'timetable_read'

    def get(self, request):
        school = (request.query_params.get('school') or '').strip()
        dept = (request.query_params.get('dept') or '').strip()
        if not school or not dept:
            return Response({'error': 'Both school and dept query parameters are required.'}, status=status.HTTP_400_BAD_REQUEST)
        programmes, branch_obj, stale = sync_programmes_and_sections(school, dept)
        return Response({
            'school': school.upper(),
            'department': dept,
            'programmes': programmes,
            'last_synced_at': branch_obj.last_synced_at.isoformat() if branch_obj and branch_obj.last_synced_at else None,
            'stale': stale,
        })


class ScheduleDetailView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'timetable_read'

    def get(self, request):
        school = (request.query_params.get('school') or '').strip()
        dept = (request.query_params.get('dept') or '').strip()
        section = (request.query_params.get('section') or '').strip()
        if not section:
            return Response({'error': 'section query parameter is required.'}, status=status.HTTP_400_BAD_REQUEST)
        try:
            payload, _, _ = get_or_sync_section_schedule(school, dept, section)
            return Response(payload)
        except Exception as exc:
            return Response(
                {'error': f'Unable to fetch timetable from official portal: {exc}'},
                status=status.HTTP_502_BAD_GATEWAY,
            )


class FacultyListView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'timetable_read'

    def get(self, request):
        school = (request.query_params.get('school') or '').strip().upper()
        dept = (request.query_params.get('dept') or '').strip().upper()
        q = (request.query_params.get('q') or '').strip().lower()

        rows, stale = sync_faculty_load()
        if school:
            rows = [r for r in rows if (r.get('school') or '').upper() == school]
        if dept:
            rows = [r for r in rows if (r.get('department') or '').upper() == dept]
        if q:
            rows = [r for r in rows if q in (r.get('name') or '').lower()]
        return Response({
            'faculty': rows[:100],
            'total_count': len(rows),
            'stale': stale,
        })


class TimetableSyncView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'timetable_sync'

    def post(self, request):
        school = (request.data.get('school') or request.query_params.get('school') or '').strip()
        dept = (request.data.get('dept') or request.query_params.get('dept') or '').strip()
        section = (request.data.get('section') or request.query_params.get('section') or '').strip()

        if section:
            try:
                payload, _, stale = get_or_sync_section_schedule(school, dept, section, force=True)
                return Response({'synced': not stale, 'schedule': payload})
            except Exception as exc:
                return Response({'error': str(exc)}, status=status.HTTP_502_BAD_GATEWAY)

        schools, meta, stale_schools = sync_schools(force=True)
        branches = []
        programmes = []
        if school:
            branches, _, _ = sync_branches_for_school(school, force=True)
        if school and dept:
            programmes, _, _ = sync_programmes_and_sections(school, dept, force=True)
        return Response({
            'synced': not stale_schools,
            'schools': schools,
            'branches': branches,
            'programmes': programmes,
            'last_synced_at': meta.last_synced_at.isoformat() if meta.last_synced_at else None,
        })


class TimetablePreferenceView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        profile, _ = Profile.objects.get_or_create(user=request.user)
        return Response({
            'school': profile.saved_timetable_school,
            'department': profile.saved_timetable_dept,
            'programme': profile.saved_timetable_programme,
            'section_id': profile.saved_timetable_section_id,
            'section_label': profile.saved_timetable_section_label,
            'reminders_enabled': profile.timetable_reminders_enabled,
        })

    def patch(self, request):
        profile, _ = Profile.objects.get_or_create(user=request.user)
        for field_key, attr in (
            ('school', 'saved_timetable_school'),
            ('department', 'saved_timetable_dept'),
            ('programme', 'saved_timetable_programme'),
            ('section_id', 'saved_timetable_section_id'),
            ('section_label', 'saved_timetable_section_label'),
        ):
            if field_key in request.data:
                setattr(profile, attr, str(request.data.get(field_key) or '').strip()[:120])
        if 'reminders_enabled' in request.data:
            profile.timetable_reminders_enabled = bool(request.data.get('reminders_enabled'))
        profile.save()
        return Response({
            'school': profile.saved_timetable_school,
            'department': profile.saved_timetable_dept,
            'programme': profile.saved_timetable_programme,
            'section_id': profile.saved_timetable_section_id,
            'section_label': profile.saved_timetable_section_label,
            'reminders_enabled': profile.timetable_reminders_enabled,
        })


class TodayDashboardView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'timetable_read'

    def get(self, request):
        profile = getattr(request.user, 'profile', None)
        if not profile or not profile.saved_timetable_section_id:
            return Response({'has_saved_timetable': False})

        try:
            payload, _, _ = get_or_sync_section_schedule(
                profile.saved_timetable_school,
                profile.saved_timetable_dept,
                profile.saved_timetable_section_id,
            )
            return Response({
                'has_saved_timetable': True,
                'reminders_enabled': profile.timetable_reminders_enabled,
                'school': payload['school'],
                'department': payload['department'],
                'programme': payload['programme'],
                'section_id': payload['section_id'],
                'section_code': payload['section_code'],
                'display_title': payload['display_title'],
                'last_synced_at': payload['last_synced_at'],
                'stale': payload['stale'],
                'live': payload['live'],
            })
        except Exception as exc:
            return Response({
                'has_saved_timetable': True,
                'section_id': profile.saved_timetable_section_id,
                'section_code': profile.saved_timetable_section_label,
                'error': str(exc),
            })


class TimetableICSExportView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        profile = getattr(request.user, 'profile', None)
        school = (request.query_params.get('school') or (profile.saved_timetable_school if profile else '')).strip()
        dept = (request.query_params.get('dept') or (profile.saved_timetable_dept if profile else '')).strip()
        section = (request.query_params.get('section') or (profile.saved_timetable_section_id if profile else '')).strip()
        if not section:
            return Response({'error': 'section parameter or saved timetable required.'}, status=status.HTTP_400_BAD_REQUEST)

        payload, _, _ = get_or_sync_section_schedule(school, dept, section)
        ics_body = build_ics_calendar(payload)
        safe_slug = (payload.get('section_code') or f'section-{section}').replace(' ', '_')
        resp = HttpResponse(ics_body, content_type='text/calendar; charset=utf-8')
        resp['Content-Disposition'] = f'attachment; filename="GBU-{safe_slug}.ics"'
        return resp

