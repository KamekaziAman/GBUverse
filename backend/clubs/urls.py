from django.urls import path
from .views import ClubListView, ClubDetailView

urlpatterns = [
    path('', ClubListView.as_view(), name='club-list'),
    path('<str:pk_or_code>/', ClubDetailView.as_view(), name='club-detail'),
]
