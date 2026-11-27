from django.contrib import admin
from .models import (
    Conversation,
    ConversationParticipant,
    Message,
    MessageAttachment,
    MessageReaction,
    UserPresence,
)


@admin.register(Conversation)
class ConversationAdmin(admin.ModelAdmin):
    list_display = ('id', 'conversation_type', 'title', 'direct_key', 'last_message_at', 'created_at')
    list_filter = ('conversation_type',)
    search_fields = ('title', 'direct_key', 'last_message_preview')


@admin.register(ConversationParticipant)
class ConversationParticipantAdmin(admin.ModelAdmin):
    list_display = ('id', 'conversation', 'user', 'role', 'is_active', 'is_muted', 'is_archived')
    list_filter = ('role', 'is_active', 'is_muted', 'is_archived')


@admin.register(Message)
class MessageAdmin(admin.ModelAdmin):
    list_display = ('id', 'conversation', 'sender', 'message_type', 'is_edited', 'is_deleted', 'created_at')
    list_filter = ('message_type', 'is_edited', 'is_deleted')
    search_fields = ('content', 'sender__username')


@admin.register(MessageAttachment)
class MessageAttachmentAdmin(admin.ModelAdmin):
    list_display = ('id', 'file_name', 'attachment_kind', 'file_size', 'uploader', 'conversation', 'created_at')
    list_filter = ('attachment_kind',)


@admin.register(MessageReaction)
class MessageReactionAdmin(admin.ModelAdmin):
    list_display = ('id', 'message', 'user', 'emoji', 'created_at')


@admin.register(UserPresence)
class UserPresenceAdmin(admin.ModelAdmin):
    list_display = ('user', 'is_online', 'active_connections', 'last_seen_at')

