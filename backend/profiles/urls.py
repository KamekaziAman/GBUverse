from django.urls import path
from .views import ProfileDetailView, SuggestedPeopleView, ToggleFollowView

urlpatterns = [
    path('me/', ProfileDetailView.as_view(), name='profile-me'),
    path('suggested/', SuggestedPeopleView.as_view(), name='profile-suggested'),
    path('<str:username>/', ProfileDetailView.as_view(), name='profile-detail'),
    path('<str:username>/follow/', ToggleFollowView.as_view(), name='profile-toggle-follow'),
]
