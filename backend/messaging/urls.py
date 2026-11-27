from django.urls import path
from .views import (
    ConversationDetailView,
    ConversationListView,
    ConversationMarkReadView,
    ConversationMessageListCreateView,
    ConversationPreferencesView,
    DirectConversationInitView,
    GroupConversationCreateView,
    GroupMemberManageView,
    MessageAttachmentUploadView,
    MessageDetailView,
    MessageReactionToggleView,
    MessagingUserSearchView,
    UnreadSummaryView,
)

urlpatterns = [
    path('unread/', UnreadSummaryView.as_view(), name='messaging-unread'),
    path('users/', MessagingUserSearchView.as_view(), name='messaging-users'),
    path('conversations/', ConversationListView.as_view(), name='messaging-conversations'),
    path('conversations/direct/', DirectConversationInitView.as_view(), name='messaging-direct-init'),
    path('conversations/group/', GroupConversationCreateView.as_view(), name='messaging-group-create'),
    path('conversations/<int:pk>/', ConversationDetailView.as_view(), name='messaging-conversation-detail'),
    path('conversations/<int:pk>/members/', GroupMemberManageView.as_view(), name='messaging-group-members'),
    path('conversations/<int:pk>/preferences/', ConversationPreferencesView.as_view(), name='messaging-preferences'),
    path('conversations/<int:pk>/read/', ConversationMarkReadView.as_view(), name='messaging-mark-read'),
    path('conversations/<int:pk>/messages/', ConversationMessageListCreateView.as_view(), name='messaging-messages'),
    path('conversations/<int:pk>/attachments/', MessageAttachmentUploadView.as_view(), name='messaging-attachments'),
    path('messages/<int:pk>/', MessageDetailView.as_view(), name='messaging-message-detail'),
    path('messages/<int:pk>/react/', MessageReactionToggleView.as_view(), name='messaging-message-react'),
]

