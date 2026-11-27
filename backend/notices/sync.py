import hashlib
import json
import logging
import os
import shutil
import subprocess
import sys
import threading
from datetime import date, timedelta
from pathlib import Path

from django.conf import settings
from django.core.cache import cache
from django.db import transaction
from django.utils import timezone

from .models import Notice, NoticeSyncState

logger = logging.getLogger(__name__)

GBU_NOTICES_SOURCE_URL = 'https://www.gbu.ac.in/page/notices'
SYNC_INTERVAL_SECONDS = 15 * 60
NOTICES_CACHE_KEY = 'gbu_official_notices_list_v1'
NOTICES_SERVICE_DIR = Path(settings.BASE_DIR) / 'notices_service'
NOTICES_CLI_PATH = NOTICES_SERVICE_DIR / 'cli.js'

_sync_lock = threading.Lock()
_scheduler_started = False


def compute_external_key(document_url, title):
    normalized = f"{(document_url or '').strip().lower()}::{(title or '').strip().lower()}"
    return hashlib.sha256(normalized.encode('utf-8')).hexdigest()


def run_gbu_notices_scraper():
    node_bin = shutil.which('node')
    if not node_bin or not NOTICES_CLI_PATH.is_file():
        return {'ok': False, 'error': 'Notices scraper runtime is unavailable.'}

    try:
        proc = subprocess.run(
            [node_bin, str(NOTICES_CLI_PATH)],
            capture_output=True,
            text=True,
            cwd=str(NOTICES_SERVICE_DIR),
            timeout=25,
            check=False,
        )
    except subprocess.TimeoutExpired:
        return {'ok': False, 'error': 'Timed out while contacting www.gbu.ac.in.'}
    except Exception:
        return {'ok': False, 'error': 'Failed to execute notices scraper.'}

    try:
        payload = json.loads((proc.stdout or '').strip() or '{}')
    except json.JSONDecodeError:
        payload = {}

    if proc.returncode != 0 or not payload.get('ok'):
        return {
            'ok': False,
            'error': payload.get('error') or 'Unable to fetch notices from www.gbu.ac.in.',
        }

    return payload


def _parse_iso_date(value):
    if not value:
        return None
    try:
        return date.fromisoformat(str(value).strip())
    except ValueError:
        return None


def get_sync_state():
    state, _ = NoticeSyncState.objects.get_or_create(
        id=1,
        defaults={'source_url': GBU_NOTICES_SOURCE_URL},
    )
    return state


def is_sync_due(state=None):
    if state is None:
        state = get_sync_state()
    if not Notice.objects.exclude(external_key='').exists():
        return True
    if not state.last_synced_at:
        return True
    return timezone.now() - state.last_synced_at >= timedelta(seconds=SYNC_INTERVAL_SECONDS)


def sync_gbu_notices(force=False):
    with _sync_lock:
        state = get_sync_state()
        if not force and not is_sync_due(state):
            return {
                'synced': False,
                'status': state.last_status,
                'error': state.last_error,
                'last_synced_at': state.last_synced_at,
                'total_notices': state.total_notices,
            }

        payload = run_gbu_notices_scraper()
        if not payload.get('ok'):
            error_msg = payload.get('error') or 'Official GBU notices source is unavailable.'
            logger.warning("GBU notices sync failed (retaining cached DB notices): %s", error_msg)
            state.last_status = 'error'
            state.last_error = error_msg
            state.last_synced_at = timezone.now()
            state.save(update_fields=['last_status', 'last_error', 'last_synced_at', 'updated_at'])
            return {
                'synced': False,
                'status': 'error',
                'error': error_msg,
                'last_synced_at': state.last_synced_at,
                'total_notices': Notice.objects.exclude(external_key='').count(),
            }

        scraped = payload.get('notices') or []
        valid_categories = {choice[0] for choice in Notice.CATEGORY_CHOICES}

        with transaction.atomic():
            # Remove any legacy mock/un-synced notices so only authentic GBU notices remain.
            Notice.objects.filter(external_key='').delete()

            seen_keys = set()
            for item in scraped:
                title = str(item.get('title') or '').strip()[:255]
                document_url = str(item.get('documentUrl') or '').strip()
                if not title or not document_url:
                    continue

                ext_key = compute_external_key(document_url, title)
                if ext_key in seen_keys:
                    continue
                seen_keys.add(ext_key)

                cat = str(item.get('category') or 'general').strip().lower()
                if cat not in valid_categories:
                    cat = 'general'

                published_dt = _parse_iso_date(item.get('publishedDate'))
                formatted_date = str(item.get('formattedDate') or '').strip()[:50]

                Notice.objects.update_or_create(
                    external_key=ext_key,
                    defaults={
                        'title': title,
                        'category': cat,
                        'summary': '',
                        'content': '',
                        'is_official': True,
                        'issued_by': 'Gautam Buddha University',
                        'target_departments': 'All Departments',
                        'importance': 'normal',
                        'pdf_attachment_url': document_url,
                        'published_date': published_dt,
                        'published_date_text': formatted_date,
                        'source_url': payload.get('sourceUrl') or GBU_NOTICES_SOURCE_URL,
                    },
                )

            if seen_keys:
                Notice.objects.exclude(external_key__in=seen_keys).delete()

        total_count = Notice.objects.exclude(external_key='').count()
        state.source_url = payload.get('sourceUrl') or GBU_NOTICES_SOURCE_URL
        state.last_status = 'success'
        state.last_error = ''
        state.last_synced_at = timezone.now()
        state.total_notices = total_count
        state.save()
        cache.delete(NOTICES_CACHE_KEY)

        return {
            'synced': True,
            'status': 'success',
            'error': '',
            'last_synced_at': state.last_synced_at,
            'total_notices': total_count,
        }


def _scheduler_loop():
    while True:
        try:
            sync_gbu_notices(force=False)
        except Exception as exc:
            logger.warning("Background GBU notices sync loop error: %s", exc)
        threading.Event().wait(SYNC_INTERVAL_SECONDS)


def start_periodic_sync_scheduler():
    global _scheduler_started
    if _scheduler_started:
        return

    skip_commands = {'test', 'makemigrations', 'migrate', 'collectstatic', 'shell', 'check'}
    if any(cmd in sys.argv for cmd in skip_commands):
        return

    # In Django StatReloader, only start background thread in the serving child process.
    if 'runserver' in sys.argv and os.environ.get('RUN_MAIN') != 'true':
        return

    _scheduler_started = True
    thread = threading.Thread(target=_scheduler_loop, name='gbu-notices-sync', daemon=True)
    thread.start()

