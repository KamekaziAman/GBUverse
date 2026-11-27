from django.urls import path
from .views import (
    EventCancelRegistrationView,
    EventCheckInView,
    EventDetailView,
    EventICSView,
    EventListCreateView,
    EventNotifyAttendeesView,
    EventRegistrationItemManageView,
    EventRegistrationView,
    EventRegistrationsManageView,
    EventReminderView,
    EventVerifyPassView,
)

urlpatterns = [
    path('', EventListCreateView.as_view(), name='event-list-create'),
    path('<str:identifier>/', EventDetailView.as_view(), name='event-detail'),
    path('<str:identifier>/register/', EventRegistrationView.as_view(), name='event-register'),
    path('<str:identifier>/cancel/', EventCancelRegistrationView.as_view(), name='event-cancel'),
    path('<str:identifier>/reminder/', EventReminderView.as_view(), name='event-reminder'),
    path('<str:identifier>/registrations/', EventRegistrationsManageView.as_view(), name='event-registrations'),
    path('<str:identifier>/registrations/<int:reg_id>/', EventRegistrationItemManageView.as_view(), name='event-registration-item'),
    path('<str:identifier>/registrations/<int:reg_id>/check-in/', EventCheckInView.as_view(), name='event-check-in'),
    path('<str:identifier>/verify-pass/', EventVerifyPassView.as_view(), name='event-verify-pass'),
    path('<str:identifier>/notify-attendees/', EventNotifyAttendeesView.as_view(), name='event-notify-attendees'),
    path('<str:identifier>/calendar.ics', EventICSView.as_view(), name='event-ics'),
]
