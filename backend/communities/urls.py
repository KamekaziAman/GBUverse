from django.urls import path
from .views import CommunityListCreateView, SuggestedCommunitiesView, ToggleJoinCommunityView

urlpatterns = [
    path('', CommunityListCreateView.as_view(), name='community-list-create'),
    path('suggested/', SuggestedCommunitiesView.as_view(), name='community-suggested'),
    path('<int:pk>/join/', ToggleJoinCommunityView.as_view(), name='community-toggle-join'),
]
