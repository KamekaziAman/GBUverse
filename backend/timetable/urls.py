from django.urls import path
from .views import (
    BranchesListView,
    FacultyListView,
    ProgrammesSectionsView,
    ScheduleDetailView,
    SchoolsListView,
    TimetableICSExportView,
    TimetablePreferenceView,
    TimetableSyncView,
    TodayDashboardView,
)

urlpatterns = [
    path('schools/', SchoolsListView.as_view(), name='timetable-schools'),
    path('branches/', BranchesListView.as_view(), name='timetable-branches'),
    path('programmes/', ProgrammesSectionsView.as_view(), name='timetable-programmes'),
    path('schedule/', ScheduleDetailView.as_view(), name='timetable-schedule'),
    path('faculty/', FacultyListView.as_view(), name='timetable-faculty'),
    path('sync/', TimetableSyncView.as_view(), name='timetable-sync'),
    path('preference/', TimetablePreferenceView.as_view(), name='timetable-preference'),
    path('today/', TodayDashboardView.as_view(), name='timetable-today'),
    path('export.ics', TimetableICSExportView.as_view(), name='timetable-export-ics'),
]

