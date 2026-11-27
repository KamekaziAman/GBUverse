from django.urls import path
from .views import (
    PostListCreateView,
    PostDetailView,
    ToggleLikeView,
    ToggleSaveView,
    ToggleRepostView,
    PostCommentListCreateView,
    VotePollView,
    TogglePinPostView,
)

urlpatterns = [
    path('', PostListCreateView.as_view(), name='post-list-create'),
    path('<int:pk>/', PostDetailView.as_view(), name='post-detail'),
    path('<int:pk>/like/', ToggleLikeView.as_view(), name='post-toggle-like'),
    path('<int:pk>/save/', ToggleSaveView.as_view(), name='post-toggle-save'),
    path('<int:pk>/repost/', ToggleRepostView.as_view(), name='post-toggle-repost'),
    path('<int:pk>/pin/', TogglePinPostView.as_view(), name='post-toggle-pin'),
    path('<int:pk>/comments/', PostCommentListCreateView.as_view(), name='post-comments'),
    path('<int:pk>/vote/', VotePollView.as_view(), name='post-vote-poll'),
]
