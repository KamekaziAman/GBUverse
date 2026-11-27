from django.urls import path
from .views import ProfileDetailView, SuggestedPeopleView, ToggleFollowView, ProfileConnectionsView

urlpatterns = [
    path('me/', ProfileDetailView.as_view(), name='profile-me'),
    path('suggested/', SuggestedPeopleView.as_view(), name='profile-suggested'),
    path('<str:username>/', ProfileDetailView.as_view(), name='profile-detail'),
    path('<str:username>/follow/', ToggleFollowView.as_view(), name='profile-toggle-follow'),
    path('<str:username>/followers/', ProfileConnectionsView.as_view(connection_type='followers'), name='profile-followers'),
    path('<str:username>/following/', ProfileConnectionsView.as_view(connection_type='following'), name='profile-following'),
]
