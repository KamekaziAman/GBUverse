from django.urls import path
from .views import CreateReportView, BlockUserView, BlockedUsersListView

urlpatterns = [
    path('report/', CreateReportView.as_view(), name='moderation-report'),
    path('blocked/', BlockedUsersListView.as_view(), name='moderation-blocked-list'),
    path('block/<str:username>/', BlockUserView.as_view(), name='moderation-block'),
]
