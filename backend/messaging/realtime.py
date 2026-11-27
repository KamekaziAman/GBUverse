from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from django.db.models import F, Q
from .models import ConversationParticipant, Message


def user_group_name(user_id):
    return f"user_{int(user_id)}"


def broadcast_to_users(user_ids, event_type, payload):
    channel_layer = get_channel_layer()
    if not channel_layer:
        return
    unique_ids = {int(uid) for uid in user_ids if uid}
    for uid in unique_ids:
        async_to_sync(channel_layer.group_send)(
            user_group_name(uid),
            {
                'type': 'messaging.event',
                'event_type': event_type,
                'payload': payload,
            },
        )


def broadcast_to_conversation(conversation_id, event_type, payload, exclude_user_id=None):
    participant_ids = list(
        ConversationParticipant.objects.filter(
            conversation_id=conversation_id,
            is_active=True,
        ).values_list('user_id', flat=True)
    )
    if exclude_user_id:
        participant_ids = [uid for uid in participant_ids if uid != exclude_user_id]
    broadcast_to_users(participant_ids, event_type, payload)


def compute_user_unread_summary(user_id):
    """
    Returns total unread messages and unread conversation count for a user
    across all active, non-archived conversations.
    """
    memberships = ConversationParticipant.objects.filter(
        user_id=user_id,
        is_active=True,
        is_archived=False,
        is_hidden=False,
    ).select_related('conversation')

    total_unread = 0
    unread_conversations = 0
    per_conversation = {}

    for membership in memberships:
        qs = Message.objects.filter(
            conversation_id=membership.conversation_id,
            is_deleted=False,
        ).exclude(sender_id=user_id)
        if membership.last_read_message_id:
            qs = qs.filter(id__gt=membership.last_read_message_id)
        count = qs.count()
        per_conversation[membership.conversation_id] = count
        if count > 0:
            unread_conversations += 1
            if not membership.is_muted:
                total_unread += count

    return {
        'total_unread_messages': total_unread,
        'unread_conversations_count': unread_conversations,
        'per_conversation': per_conversation,
    }


def broadcast_unread_sync(user_ids):
    from notifications.models import Notification
    for uid in {int(u) for u in user_ids if u}:
        summary = compute_user_unread_summary(uid)
        notif_unread = Notification.objects.filter(recipient_id=uid, is_read=False).count()
        broadcast_to_users(
            [uid],
            'unread.sync',
            {
                'total_unread_messages': summary['total_unread_messages'],
                'unread_conversations_count': summary['unread_conversations_count'],
                'notification_unread_count': notif_unread,
            },
        )

