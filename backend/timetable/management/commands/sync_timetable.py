from django.core.management.base import BaseCommand
from timetable.models import TimetableSection
from timetable.services import (
    get_or_sync_section_schedule,
    sync_branches_for_school,
    sync_faculty_load,
    sync_programmes_and_sections,
    sync_schools,
)


class Command(BaseCommand):
    help = 'Synchronize schools, branches, programmes, faculty load, and cached sections from mygbu.in/schd/'

    def handle(self, *args, **options):
        schools, _, _ = sync_schools(force=True)
        self.stdout.write(f"Synced {len(schools)} schools.")
        for s in schools:
            branches, _, _ = sync_branches_for_school(s['code'], force=True)
            for b in branches:
                sync_programmes_and_sections(s['code'], b['code'], force=True)
        for sec in TimetableSection.objects.exclude(schedule_json={}).select_related('programme__branch__school'):
            get_or_sync_section_schedule(
                sec.programme.branch.school.code,
                sec.programme.branch.code,
                sec.section_id,
                force=True,
            )
        faculty, _ = sync_faculty_load(force=True)
        self.stdout.write(self.style.SUCCESS(f"Timetable sync complete ({len(faculty)} faculty records)."))

