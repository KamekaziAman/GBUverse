from django.urls import path
from .views import ResourceListCreateView, ResourceDetailView, ToggleBookmarkResourceView, DownloadResourceCounterView

urlpatterns = [
    path('', ResourceListCreateView.as_view(), name='resource-list-create'),
    path('<int:pk>/', ResourceDetailView.as_view(), name='resource-detail'),
    path('<int:pk>/bookmark/', ToggleBookmarkResourceView.as_view(), name='resource-toggle-bookmark'),
    path('<int:pk>/download/', DownloadResourceCounterView.as_view(), name='resource-download'),
]
