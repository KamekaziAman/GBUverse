import logging
from datetime import datetime, timedelta
from urllib.parse import urlencode

from django.core.cache import cache
from django.db import transaction
from django.utils import timezone

from .models import (
    FacultyLoadRecord,
    TimetableBranch,
    TimetableProgramme,
    TimetableSchool,
    TimetableSection,
    TimetableSyncMeta,
)
from .scraper import (
    BASE_PORTAL_URL,
    FACULTY_LOAD_URL,
    extract_semester_and_group,
    fetch_portal_html,
    parse_faculty_load_page,
    parse_navigation_context,
    parse_timetable_page,
)

logger = logging.getLogger(__name__)

SYNC_INTERVAL_SECONDS = 30 * 60  # 30 minutes auto-sync window

SCHOOL_DISPLAY_NAMES = {
    'SOBSC': 'School of Buddhist Studies & Civilization',
    'SOBT': 'School of Biotechnology',
    'SOE': 'School of Engineering',
    'SOHSS': 'School of Humanities & Social Sciences',
    'SOICT': 'School of Information & Communication Technology',
    'SOLJG': 'School of Law, Justice & Governance',
    'SOM': 'School of Management',
    'SOVSAS': 'School of Vocational Studies & Applied Sciences',
}

DAY_TO_RRULE = {
    'Mon': 'MO',
    'Tue': 'TU',
    'Wed': 'WE',
    'Thu': 'TH',
    'Fri': 'FR',
    'Sat': 'SA',
    'Sun': 'SU',
}
WEEKDAY_CODES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']


def _is_fresh(synced_at):
    if not synced_at:
        return False
    return (timezone.now() - synced_at).total_seconds() < SYNC_INTERVAL_SECONDS


def sync_schools(force=False):
    cache_key = 'timetable:schools:v1'
    meta, _ = TimetableSyncMeta.objects.get_or_create(key='catalog')
    existing = list(TimetableSchool.objects.all())

    if not force and existing and _is_fresh(meta.last_synced_at):
        cached = cache.get(cache_key)
        if cached is not None:
            return cached, meta, False

    try:
        html = fetch_portal_html(BASE_PORTAL_URL)
        nav = parse_navigation_context(html)
        school_codes = nav['schools']
        term_label = nav['term_label']
        now = timezone.now()

        if school_codes:
            with transaction.atomic():
                for code in school_codes:
                    TimetableSchool.objects.update_or_create(
                        code=code,
                        defaults={
                            'name': SCHOOL_DISPLAY_NAMES.get(code, code),
                            'term_label': term_label,
                            'last_synced_at': now,
                        },
                    )
                meta.term_label = term_label
                meta.last_synced_at = now
                meta.last_status = 'ok'
                meta.last_error = ''
                meta.save()
        schools_qs = list(TimetableSchool.objects.all())
        data = [
            {
                'code': s.code,
                'name': s.name or SCHOOL_DISPLAY_NAMES.get(s.code, s.code),
                'term_label': s.term_label,
                'last_synced_at': s.last_synced_at.isoformat() if s.last_synced_at else None,
            }
            for s in schools_qs
        ]
        cache.set(cache_key, data, SYNC_INTERVAL_SECONDS)
        return data, meta, False
    except Exception as exc:
        logger.warning('Timetable school sync failed: %s', exc)
        meta.last_status = 'error'
        meta.last_error = str(exc)[:400]
        meta.save(update_fields=['last_status', 'last_error'])
        fallback = [
            {
                'code': s.code,
                'name': s.name or SCHOOL_DISPLAY_NAMES.get(s.code, s.code),
                'term_label': s.term_label,
                'last_synced_at': s.last_synced_at.isoformat() if s.last_synced_at else None,
            }
            for s in existing
        ]
        return fallback, meta, True


def sync_branches_for_school(school_code, force=False):
    school_code = (school_code or '').strip().upper()
    cache_key = f'timetable:branches:{school_code}:v1'
    school_obj = TimetableSchool.objects.filter(code=school_code).first()
    existing = list(TimetableBranch.objects.filter(school__code=school_code))

    if not force and school_obj and existing and _is_fresh(school_obj.last_synced_at):
        cached = cache.get(cache_key)
        if cached is not None:
            return cached, school_obj, False

    try:
        url = f"{BASE_PORTAL_URL}?{urlencode({'name': school_code})}"
        html = fetch_portal_html(url)
        nav = parse_navigation_context(html)
        now = timezone.now()

        with transaction.atomic():
            school_obj, _ = TimetableSchool.objects.update_or_create(
                code=school_code,
                defaults={
                    'name': SCHOOL_DISPLAY_NAMES.get(school_code, school_code),
                    'term_label': nav['term_label'],
                    'last_synced_at': now,
                },
            )
            for dept in nav['branches']:
                TimetableBranch.objects.update_or_create(
                    school=school_obj,
                    code=dept,
                    defaults={'last_synced_at': now},
                )

        branches = list(TimetableBranch.objects.filter(school=school_obj))
        data = [
            {
                'code': b.code,
                'school': school_code,
                'last_synced_at': b.last_synced_at.isoformat() if b.last_synced_at else None,
            }
            for b in branches
        ]
        cache.set(cache_key, data, SYNC_INTERVAL_SECONDS)
        return data, school_obj, False
    except Exception as exc:
        logger.warning('Timetable branches sync failed for %s: %s', school_code, exc)
        fallback = [
            {
                'code': b.code,
                'school': school_code,
                'last_synced_at': b.last_synced_at.isoformat() if b.last_synced_at else None,
            }
            for b in existing
        ]
        return fallback, school_obj, True


def sync_programmes_and_sections(school_code, dept_code, force=False):
    school_code = (school_code or '').strip().upper()
    dept_code = (dept_code or '').strip()
    cache_key = f'timetable:progs:{school_code}:{dept_code}:v1'

    branch_obj = TimetableBranch.objects.filter(school__code=school_code, code__iexact=dept_code).select_related('school').first()
    existing_progs = list(TimetableProgramme.objects.filter(branch=branch_obj).prefetch_related('sections')) if branch_obj else []

    if not force and branch_obj and existing_progs and _is_fresh(branch_obj.last_synced_at):
        cached = cache.get(cache_key)
        if cached is not None:
            return cached, branch_obj, False

    try:
        url = f"{BASE_PORTAL_URL}?{urlencode({'name': school_code, 'dept': dept_code, 'section': 0})}"
        html = fetch_portal_html(url)
        nav = parse_navigation_context(html)
        now = timezone.now()

        with transaction.atomic():
            school_obj, _ = TimetableSchool.objects.get_or_create(
                code=school_code,
                defaults={'name': SCHOOL_DISPLAY_NAMES.get(school_code, school_code)},
            )
            branch_obj, _ = TimetableBranch.objects.update_or_create(
                school=school_obj,
                code=dept_code,
                defaults={'last_synced_at': now},
            )
            for prog_info in nav['programmes']:
                prog_code = prog_info['code']
                prog_obj, _ = TimetableProgramme.objects.update_or_create(
                    branch=branch_obj,
                    code=prog_code,
                    defaults={'name': prog_code},
                )
                for sec in prog_info['sections']:
                    sem_label, batch_group = extract_semester_and_group(sec['code'])
                    sec_url = f"{BASE_PORTAL_URL}?{urlencode({'name': school_code, 'dept': dept_code, 'section': sec['section_id']})}"
                    TimetableSection.objects.update_or_create(
                        programme=prog_obj,
                        section_id=sec['section_id'],
                        defaults={
                            'code': sec['code'],
                            'semester_label': sem_label,
                            'batch_group': batch_group,
                            'term_label': nav['term_label'],
                            'source_url': sec_url,
                        },
                    )

        progs_qs = list(TimetableProgramme.objects.filter(branch=branch_obj).prefetch_related('sections'))
        data = _serialize_programmes(progs_qs)
        cache.set(cache_key, data, SYNC_INTERVAL_SECONDS)
        return data, branch_obj, False
    except Exception as exc:
        logger.warning('Timetable programmes sync failed for %s/%s: %s', school_code, dept_code, exc)
        return _serialize_programmes(existing_progs), branch_obj, True


def _serialize_programmes(progs_qs):
    result = []
    for p in progs_qs:
        sections = [
            {
                'section_id': s.section_id,
                'code': s.code,
                'semester_label': s.semester_label,
                'batch_group': s.batch_group,
                'display_title': s.display_title,
                'last_synced_at': s.last_synced_at.isoformat() if s.last_synced_at else None,
            }
            for s in p.sections.all()
        ]
        semesters = sorted({s['semester_label'] for s in sections if s['semester_label']})
        result.append({
            'code': p.code,
            'name': p.name or p.code,
            'semesters': semesters,
            'sections': sections,
        })
    return result


def get_or_sync_section_schedule(school_code, dept_code, section_id, force=False):
    school_code = (school_code or '').strip().upper()
    dept_code = (dept_code or '').strip()
    section_id = str(section_id or '').strip()
    cache_key = f'timetable:sec:{school_code}:{dept_code}:{section_id}:v1'

    sec_obj = (
        TimetableSection.objects.filter(
            section_id=section_id,
            programme__branch__school__code=school_code,
        )
        .select_related('programme', 'programme__branch', 'programme__branch__school')
        .first()
    )
    if not sec_obj:
        sec_obj = (
            TimetableSection.objects.filter(section_id=section_id)
            .select_related('programme', 'programme__branch', 'programme__branch__school')
            .first()
        )

    if not force and sec_obj and sec_obj.schedule_json and _is_fresh(sec_obj.last_synced_at):
        cached = cache.get(cache_key)
        if cached is not None:
            return cached, sec_obj, False

    # Ensure programme tree exists if section wasn't cataloged yet
    if not sec_obj and school_code and dept_code:
        sync_programmes_and_sections(school_code, dept_code, force=False)
        sec_obj = (
            TimetableSection.objects.filter(section_id=section_id)
            .select_related('programme', 'programme__branch', 'programme__branch__school')
            .first()
        )

    effective_dept = dept_code or (sec_obj.programme.branch.code if sec_obj else '')
    effective_school = school_code or (sec_obj.programme.branch.school.code if sec_obj else '')

    query_params = {'name': effective_school, 'section': section_id}
    if effective_dept:
        query_params['dept'] = effective_dept
    source_url = f"{BASE_PORTAL_URL}?{urlencode(query_params)}"

    try:
        html = fetch_portal_html(source_url)
        parsed = parse_timetable_page(html, source_url=source_url)
        now = timezone.now()

        if sec_obj is None:
            school_obj, _ = TimetableSchool.objects.get_or_create(
                code=effective_school or 'GBU',
                defaults={'name': SCHOOL_DISPLAY_NAMES.get(effective_school, effective_school)},
            )
            branch_obj, _ = TimetableBranch.objects.get_or_create(
                school=school_obj,
                code=effective_dept or 'GEN',
            )
            prog_obj, _ = TimetableProgramme.objects.get_or_create(
                branch=branch_obj,
                code=parsed.get('display_title') or 'Programme',
            )
            sec_obj = TimetableSection.objects.create(
                programme=prog_obj,
                section_id=section_id,
                code=parsed.get('display_title') or f"Section-{section_id}",
                source_url=source_url,
            )

        sec_obj.display_title = parsed.get('display_title') or sec_obj.display_title
        sec_obj.term_label = parsed.get('term_label') or sec_obj.term_label
        sec_obj.source_url = source_url
        sec_obj.print_url = parsed.get('print_url') or ''
        sec_obj.schedule_json = parsed
        sec_obj.last_synced_at = now
        sec_obj.last_sync_status = 'ok'
        sec_obj.last_sync_error = ''
        sec_obj.save()

        payload = _serialize_section_schedule(sec_obj, stale=False)
        cache.set(cache_key, payload, SYNC_INTERVAL_SECONDS)
        return payload, sec_obj, False
    except Exception as exc:
        logger.warning('Timetable schedule sync failed for section %s: %s', section_id, exc)
        if sec_obj and sec_obj.schedule_json:
            sec_obj.last_sync_status = 'error'
            sec_obj.last_sync_error = str(exc)[:400]
            sec_obj.save(update_fields=['last_sync_status', 'last_sync_error'])
            return _serialize_section_schedule(sec_obj, stale=True, warning='Official portal is unreachable. Showing last synced timetable.'), sec_obj, True
        raise


def _serialize_section_schedule(sec_obj, stale=False, warning=''):
    sched = sec_obj.schedule_json or {}
    live = compute_live_context(sched)
    return {
        'school': sec_obj.programme.branch.school.code,
        'school_name': sec_obj.programme.branch.school.name or SCHOOL_DISPLAY_NAMES.get(sec_obj.programme.branch.school.code, ''),
        'department': sec_obj.programme.branch.code,
        'programme': sec_obj.programme.code,
        'section_id': sec_obj.section_id,
        'section_code': sec_obj.code,
        'semester_label': sec_obj.semester_label,
        'batch_group': sec_obj.batch_group,
        'display_title': sec_obj.display_title or sec_obj.code,
        'term_label': sec_obj.term_label or sched.get('term_label', ''),
        'source_url': sec_obj.source_url or BASE_PORTAL_URL,
        'print_url': sec_obj.print_url or '',
        'time_slots': sched.get('time_slots', []),
        'days': sched.get('days', []),
        'subjects': sched.get('subjects', []),
        'live': live,
        'last_synced_at': sec_obj.last_synced_at.isoformat() if sec_obj.last_synced_at else None,
        'sync_status': sec_obj.last_sync_status,
        'stale': stale,
        'warning': warning,
    }


def compute_live_context(schedule_json, now_dt=None):
    """Compute today's day code, current lecture, and next upcoming lecture countdown in IST."""
    local_now = timezone.localtime(now_dt or timezone.now())
    today_code = WEEKDAY_CODES[local_now.weekday()]
    now_hhmm = local_now.strftime('%H:%M')

    days = schedule_json.get('days', [])
    today_obj = next((d for d in days if d.get('day') == today_code), None)
    today_blocks = today_obj.get('blocks', []) if today_obj else []
    today_slots = today_obj.get('slots', []) if today_obj else []

    current_lecture = None
    next_lecture = None

    for blk in today_blocks:
        st = blk.get('start_time') or ''
        et = blk.get('end_time') or ''
        if st and et:
            if st <= now_hhmm < et:
                end_dt = _today_time_to_dt(local_now, et)
                remaining_mins = max(0, int((end_dt - local_now).total_seconds() // 60))
                current_lecture = {**blk, 'day': today_code, 'minutes_remaining': remaining_mins}
            elif st > now_hhmm and next_lecture is None:
                start_dt = _today_time_to_dt(local_now, st)
                mins_until = max(0, int((start_dt - local_now).total_seconds() // 60))
                next_lecture = {
                    **blk,
                    'day': today_code,
                    'is_today': True,
                    'minutes_until': mins_until,
                    'starts_at': start_dt.isoformat(),
                }

    # If no more classes today, look up next day with scheduled blocks
    if next_lecture is None and days:
        today_idx = local_now.weekday()
        for offset in range(1, 8):
            target_idx = (today_idx + offset) % 7
            target_code = WEEKDAY_CODES[target_idx]
            target_day = next((d for d in days if d.get('day') == target_code), None)
            if target_day and target_day.get('blocks'):
                first_blk = target_day['blocks'][0]
                st = first_blk.get('start_time') or '08:30'
                target_date = (local_now + timedelta(days=offset)).date()
                hh, mm = map(int, st.split(':'))
                start_dt = local_now.replace(year=target_date.year, month=target_date.month, day=target_date.day, hour=hh, minute=mm, second=0, microsecond=0)
                mins_until = max(0, int((start_dt - local_now).total_seconds() // 60))
                next_lecture = {
                    **first_blk,
                    'day': target_code,
                    'is_today': False,
                    'minutes_until': mins_until,
                    'starts_at': start_dt.isoformat(),
                }
                break

    return {
        'today_day': today_code,
        'current_time': now_hhmm,
        'today_blocks': today_blocks,
        'today_slots': today_slots,
        'current_lecture': current_lecture,
        'next_lecture': next_lecture,
    }


def _today_time_to_dt(local_now, hhmm):
    hh, mm = map(int, hhmm.split(':'))
    return local_now.replace(hour=hh, minute=mm, second=0, microsecond=0)


def sync_faculty_load(force=False):
    cache_key = 'timetable:faculty_load:v1'
    meta, _ = TimetableSyncMeta.objects.get_or_create(key='faculty_load')
    existing = list(FacultyLoadRecord.objects.all())

    if not force and existing and _is_fresh(meta.last_synced_at):
        cached = cache.get(cache_key)
        if cached is not None:
            return cached, False

    try:
        html = fetch_portal_html(FACULTY_LOAD_URL, timeout=15)
        rows = parse_faculty_load_page(html)
        now = timezone.now()
        if rows:
            with transaction.atomic():
                for r in rows:
                    FacultyLoadRecord.objects.update_or_create(
                        faculty_id=r['faculty_id'],
                        defaults={
                            'name': r['name'],
                            'school': r['school'],
                            'department': r['department'],
                            'total_load': r['total_load'],
                            'unique_periods': r['unique_periods'],
                            'distinct_subjects': r['distinct_subjects'],
                        },
                    )
                meta.source_url = FACULTY_LOAD_URL
                meta.last_synced_at = now
                meta.last_status = 'ok'
                meta.last_error = ''
                meta.save()
        all_rows = list(FacultyLoadRecord.objects.values(
            'faculty_id', 'name', 'school', 'department', 'total_load', 'unique_periods', 'distinct_subjects'
        ))
        cache.set(cache_key, all_rows, SYNC_INTERVAL_SECONDS)
        return all_rows, False
    except Exception as exc:
        logger.warning('Faculty load sync failed: %s', exc)
        fallback = list(FacultyLoadRecord.objects.values(
            'faculty_id', 'name', 'school', 'department', 'total_load', 'unique_periods', 'distinct_subjects'
        ))
        return fallback, True


def _ics_escape(text):
    return (
        str(text or '')
        .replace('\\', '\\\\')
        .replace(';', '\\;')
        .replace(',', '\\,')
        .replace('\n', '\\n')
    )


def build_ics_calendar(section_payload):
    """Generate RFC 5545 ICS calendar for recurring weekly lectures in Asia/Kolkata."""
    local_now = timezone.localtime(timezone.now())
    # Align DTSTART to the current week's Monday..Sunday dates
    monday_date = local_now.date() - timedelta(days=local_now.weekday())
    day_offset = {d: idx for idx, d in enumerate(WEEKDAY_CODES)}

    sec_title = section_payload.get('display_title') or section_payload.get('section_code') or 'GBU Timetable'
    lines = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//GBUverse//Campus Timetable//EN',
        'CALSCALE:GREGORIAN',
        f'X-WR-CALNAME:{_ics_escape(sec_title)}',
        'X-WR-TIMEZONE:Asia/Kolkata',
    ]

    stamp = datetime.utcnow().strftime('%Y%m%dT%H%M%SZ')
    uid_base = f"{section_payload.get('school', 'gbu')}-{section_payload.get('section_id', '0')}"

    for day_obj in section_payload.get('days', []):
        d_code = day_obj.get('day')
        if d_code not in day_offset:
            continue
        rrule_day = DAY_TO_RRULE[d_code]
        event_date = monday_date + timedelta(days=day_offset[d_code])
        date_str = event_date.strftime('%Y%m%d')

        for blk in day_obj.get('blocks', []):
            st = (blk.get('start_time') or '').replace(':', '')
            et = (blk.get('end_time') or '').replace(':', '')
            if len(st) != 4 or len(et) != 4:
                continue
            entries = blk.get('entries') or []
            if not entries:
                continue

            subj_titles = ' / '.join(
                f"{e.get('subject_code')}: {e.get('subject_name')}" if e.get('subject_name') and e.get('subject_name') != e.get('subject_code') else e.get('subject_code', '')
                for e in entries
            )
            rooms = ', '.join(
                f"{e.get('room')}{(' ' + e.get('group')) if e.get('group') else ''}".strip()
                for e in entries if e.get('room')
            )
            faculty = ', '.join(
                f"{e.get('faculty_name') or e.get('faculty_abr')} ({e.get('faculty_abr')})"
                for e in entries if e.get('faculty_abr')
            )
            kind = (blk.get('session_type') or 'lecture').title()

            lines.extend([
                'BEGIN:VEVENT',
                f'UID:{uid_base}-{d_code}-{blk.get("start_slot")}@gbuverse.local',
                f'DTSTAMP:{stamp}',
                f'DTSTART;TZID=Asia/Kolkata:{date_str}T{st}00',
                f'DTEND;TZID=Asia/Kolkata:{date_str}T{et}00',
                f'RRULE:FREQ=WEEKLY;BYDAY={rrule_day}',
                f'SUMMARY:{_ics_escape(f"[{kind}] {subj_titles}")}',
                f'LOCATION:{_ics_escape(rooms or "GBU Campus")}',
                f'DESCRIPTION:{_ics_escape(f"{sec_title} | Faculty: {faculty}")}',
                'END:VEVENT',
            ])

    lines.append('END:VCALENDAR')
    return '\r\n'.join(lines) + '\r\n'

