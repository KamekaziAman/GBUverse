from django.urls import path
from .views import EventListView, EventDetailView, ToggleEventRegistrationView

urlpatterns = [
    path('', EventListView.as_view(), name='event-list'),
    path('<int:pk>/', EventDetailView.as_view(), name='event-detail'),
    path('<int:pk>/register/', ToggleEventRegistrationView.as_view(), name='event-toggle-register'),
]
