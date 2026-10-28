from django.urls import path
from .views import CreateReportView, BlockUserView

urlpatterns = [
    path('report/', CreateReportView.as_view(), name='moderation-report'),
    path('block/<str:username>/', BlockUserView.as_view(), name='moderation-block'),
]
