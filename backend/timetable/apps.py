import logging
import sys
import threading
import time
from django.apps import AppConfig

logger = logging.getLogger(__name__)
_SYNC_THREAD_STARTED = False


def _background_sync_loop():
    from timetable.models import TimetableSection
    from timetable.services import (
        SYNC_INTERVAL_SECONDS,
        get_or_sync_section_schedule,
        sync_faculty_load,
        sync_schools,
    )

    # Slight startup delay so server binds port 8000 first
    time.sleep(5)
    while True:
        try:
            sync_schools(force=False)
            for sec in TimetableSection.objects.exclude(schedule_json={}).select_related('programme__branch__school')[:25]:
                get_or_sync_section_schedule(
                    sec.programme.branch.school.code,
                    sec.programme.branch.code,
                    sec.section_id,
                    force=False,
                )
            sync_faculty_load(force=False)
        except Exception as exc:
            logger.debug('Background timetable sync iteration skipped: %s', exc)
        time.sleep(SYNC_INTERVAL_SECONDS)


class TimetableConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'timetable'

    def ready(self):
        global _SYNC_THREAD_STARTED
        if _SYNC_THREAD_STARTED:
            return
        cmd = ' '.join(sys.argv).lower()
        if any(skip in cmd for skip in ('test', 'makemigrations', 'migrate', 'shell', 'check', 'collectstatic')):
            return
        if any(srv in cmd for srv in ('runserver', 'daphne')):
            _SYNC_THREAD_STARTED = True
            t = threading.Thread(target=_background_sync_loop, name='timetable-30m-sync', daemon=True)
            t.start()
