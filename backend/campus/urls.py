from django.urls import path
from .views import CampusLocationListView, CampusLocationDetailView

urlpatterns = [
    path('', CampusLocationListView.as_view(), name='campus-location-list'),
    path('<int:pk>/', CampusLocationDetailView.as_view(), name='campus-location-detail'),
]
