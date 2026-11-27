from django.contrib import admin
from .models import (
    FacultyLoadRecord,
    TimetableBranch,
    TimetableProgramme,
    TimetableSchool,
    TimetableSection,
    TimetableSyncMeta,
)

admin.site.register(TimetableSyncMeta)
admin.site.register(TimetableSchool)
admin.site.register(TimetableBranch)
admin.site.register(TimetableProgramme)
admin.site.register(TimetableSection)
admin.site.register(FacultyLoadRecord)

