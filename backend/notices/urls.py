from django.urls import path
from .views import NoticeDetailView, NoticeListView, NoticeSyncView

urlpatterns = [
    path('', NoticeListView.as_view(), name='notice-list'),
    path('sync/', NoticeSyncView.as_view(), name='notice-sync'),
    path('<int:pk>/', NoticeDetailView.as_view(), name='notice-detail'),
]
