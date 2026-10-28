from django.urls import path
from .views import NotificationListView, MarkSingleNotificationReadView

urlpatterns = [
    path('', NotificationListView.as_view(), name='notification-list'),
    path('<int:pk>/read/', MarkSingleNotificationReadView.as_view(), name='notification-read'),
]
