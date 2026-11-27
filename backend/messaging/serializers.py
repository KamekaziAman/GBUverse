from collections import defaultdict
from django.conf import settings
from rest_framework import serializers
from .models import (
    Conversation,
    ConversationParticipant,
    Message,
    MessageAttachment,
    MessageReaction,
    UserPresence,
)
from .security import are_mutual_followers, get_block_sets


def serialize_user_summary(user, viewer_id=None, blocked_ids=None, mutual_follow_ids=None):
    if not user:
        return None
    profile = getattr(user, 'profile', None)
    presence = getattr(user, 'presence', None)
    is_blocked = bool(blocked_ids and user.id in blocked_ids)
    if is_blocked or not viewer_id or viewer_id == user.id:
        can_message = False
    elif mutual_follow_ids is not None:
        can_message = user.id in mutual_follow_ids
    else:
        can_message = are_mutual_followers(viewer_id, user.id)

    display_name = (
        profile.display_name
        if profile and profile.display_name
        else user.username
    )
    return {
        'id': user.id,
        'username': user.username,
        'display_name': display_name,
        'avatar': (profile.avatar if profile else '') or '',
        'department': (profile.department if profile else '') or '',
        'academic_year': (profile.academic_year if profile else '') or '',
        'role': user.role,
        'is_verified': bool(profile.is_verified) if profile else bool(user.is_email_verified),
        'is_online': False if is_blocked else (bool(presence.is_online) if presence else False),
        'last_seen_at': None if is_blocked else (presence.last_seen_at.isoformat() if presence and presence.last_seen_at else None),
        'can_message': can_message,
    }


def serialize_attachment(att):
    file_url = ''
    if att.file:
        rel = att.file.url
        file_url = rel if rel.startswith('/') else f"/{rel}"
    return {
        'id': att.id,
        'file_url': file_url,
        'file_name': att.file_name,
        'file_size': att.file_size,
        'mime_type': att.mime_type,
        'attachment_kind': att.attachment_kind,
        'created_at': att.created_at.isoformat() if att.created_at else None,
    }


def serialize_reactions(reactions, viewer_id=None):
    grouped = defaultdict(lambda: {'emoji': '', 'count': 0, 'reacted_by_me': False, 'users': []})
    for r in reactions:
        bucket = grouped[r.emoji]
        bucket['emoji'] = r.emoji
        bucket['count'] += 1
        if viewer_id and r.user_id == viewer_id:
            bucket['reacted_by_me'] = True
        u_prof = getattr(r.user, 'profile', None)
        bucket['users'].append({
            'id': r.user_id,
            'username': r.user.username,
            'display_name': (u_prof.display_name if u_prof and u_prof.display_name else r.user.username),
        })
    return list(grouped.values())


def compute_delivery_status(message, active_participants, viewer_id):
    """Returns ('sent'|'delivered'|'read', read_by_count) for sender's own messages."""
    if message.message_type == Message.TYPE_SYSTEM:
        return None, 0

    others = [p for p in active_participants if p.user_id != message.sender_id]
    read_count = 0
    delivered_count = 0

    for p in others:
        is_read = bool(
            (p.last_read_message_id and p.last_read_message_id >= message.id)
            or (p.last_read_at and message.created_at and p.last_read_at >= message.created_at)
        )
        is_delivered = is_read or bool(
            p.last_delivered_at and message.created_at and p.last_delivered_at >= message.created_at
        )
        if is_read:
            read_count += 1
        if is_delivered:
            delivered_count += 1

    if viewer_id and message.sender_id != viewer_id:
        return None, read_count

    if read_count > 0:
        return 'read', read_count
    if delivered_count > 0:
        return 'delivered', 0
    return 'sent', 0


def serialize_message(message, viewer_id=None, active_participants=None, blocked_ids=None):
    if active_participants is None:
        active_participants = list(
            ConversationParticipant.objects.filter(
                conversation_id=message.conversation_id,
                is_active=True,
            ).select_related('user', 'user__profile', 'user__presence')
        )

    delivery_status, read_by_count = compute_delivery_status(message, active_participants, viewer_id)

    reply_data = None
    if message.reply_to:
        rt = message.reply_to
        rt_prof = getattr(rt.sender, 'profile', None) if rt.sender else None
        reply_data = {
            'id': rt.id,
            'sender_id': rt.sender_id,
            'sender_username': rt.sender.username if rt.sender else 'system',
            'sender_name': (
                rt_prof.display_name
                if rt_prof and rt_prof.display_name
                else (rt.sender.username if rt.sender else 'System')
            ),
            'message_type': rt.message_type,
            'is_deleted': rt.is_deleted,
            'content': 'This message was deleted' if rt.is_deleted else (rt.content[:160] if rt.content else ('Attachment' if rt.message_type != Message.TYPE_TEXT else '')),
        }

    attachments = [] if message.is_deleted else [serialize_attachment(a) for a in message.attachments.all()]
    reactions = [] if message.is_deleted else serialize_reactions(message.reactions.all(), viewer_id=viewer_id)

    return {
        'id': message.id,
        'conversation_id': message.conversation_id,
        'client_msg_id': message.client_msg_id or '',
        'sender': serialize_user_summary(message.sender, viewer_id=viewer_id, blocked_ids=blocked_ids),
        'message_type': message.message_type,
        'content': 'This message was deleted' if message.is_deleted else message.content,
        'reply_to': reply_data,
        'attachments': attachments,
        'reactions': reactions,
        'is_edited': message.is_edited,
        'edited_at': message.edited_at.isoformat() if message.edited_at else None,
        'is_deleted': message.is_deleted,
        'deleted_at': message.deleted_at.isoformat() if message.deleted_at else None,
        'delivery_status': delivery_status,
        'read_by_count': read_by_count,
        'created_at': message.created_at.isoformat() if message.created_at else None,
    }


def serialize_conversation(conversation, viewer_id, block_sets=None):
    if block_sets is None:
        blocked_by_me, blocked_me = get_block_sets(viewer_id)
    else:
        blocked_by_me, blocked_me = block_sets
    all_blocked = blocked_by_me | blocked_me

    all_participants = list(
        conversation.participants.select_related('user', 'user__profile', 'user__presence').order_by('joined_at', 'id')
    )
    active_participants = [p for p in all_participants if p.is_active]
    my_membership = next((p for p in all_participants if p.user_id == viewer_id), None)

    other_user = None
    is_blocked_by_me = False
    has_blocked_me = False
    is_mutual_follow = True

    if conversation.conversation_type == Conversation.TYPE_DIRECT:
        other_part = next((p for p in all_participants if p.user_id != viewer_id), None)
        is_mutual_follow = False
        if other_part:
            is_blocked_by_me = other_part.user_id in blocked_by_me
            has_blocked_me = other_part.user_id in blocked_me
            is_mutual_follow = are_mutual_followers(viewer_id, other_part.user_id)
            other_user = serialize_user_summary(
                other_part.user,
                viewer_id=viewer_id,
                blocked_ids=all_blocked,
                mutual_follow_ids={other_part.user_id} if is_mutual_follow else set(),
            )

    # Compute unread count for viewer
    unread_qs = Message.objects.filter(
        conversation_id=conversation.id,
        is_deleted=False,
    ).exclude(sender_id=viewer_id)
    if my_membership and my_membership.last_read_message_id:
        unread_qs = unread_qs.filter(id__gt=my_membership.last_read_message_id)
    unread_count = unread_qs.count() if (my_membership and my_membership.is_active) else 0

    last_msg = (
        Message.objects.filter(conversation_id=conversation.id)
        .select_related('sender', 'sender__profile')
        .order_by('-id')
        .first()
    )
    last_msg_delivery = None
    if last_msg and last_msg.sender_id == viewer_id:
        last_msg_delivery, _ = compute_delivery_status(last_msg, active_participants, viewer_id)

    return {
        'id': conversation.id,
        'conversation_type': conversation.conversation_type,
        'title': (
            other_user['display_name']
            if conversation.conversation_type == Conversation.TYPE_DIRECT and other_user
            else (conversation.title or 'Campus Group')
        ),
        'description': conversation.description,
        'avatar': (
            other_user['avatar']
            if conversation.conversation_type == Conversation.TYPE_DIRECT and other_user
            else conversation.avatar
        ),
        'created_by_id': conversation.created_by_id,
        'other_user': other_user,
        'is_blocked_by_me': is_blocked_by_me,
        'has_blocked_me': has_blocked_me,
        'is_blocked': is_blocked_by_me or has_blocked_me,
        'is_mutual_follow': is_mutual_follow,
        'can_send_messages': (not (is_blocked_by_me or has_blocked_me)) and is_mutual_follow,
        'participants': [
            {
                'user': serialize_user_summary(p.user, viewer_id=viewer_id, blocked_ids=all_blocked),
                'role': p.role,
                'is_active': p.is_active,
                'joined_at': p.joined_at.isoformat() if p.joined_at else None,
                'last_read_at': p.last_read_at.isoformat() if p.last_read_at else None,
            }
            for p in active_participants
        ],
        'members_count': len(active_participants),
        'my_membership': {
            'role': my_membership.role if my_membership else 'member',
            'is_active': my_membership.is_active if my_membership else False,
            'is_muted': my_membership.is_muted if my_membership else False,
            'is_archived': my_membership.is_archived if my_membership else False,
            'last_read_message_id': my_membership.last_read_message_id if my_membership else None,
            'last_read_at': my_membership.last_read_at.isoformat() if my_membership and my_membership.last_read_at else None,
        },
        'unread_count': unread_count,
        'last_message_at': conversation.last_message_at.isoformat() if conversation.last_message_at else None,
        'last_message_preview': conversation.last_message_preview,
        'last_message_sender_id': conversation.last_message_sender_id,
        'last_message_sender_name': (
            (getattr(getattr(last_msg.sender, 'profile', None), 'display_name', '') or last_msg.sender.username)
            if last_msg and last_msg.sender
            else ''
        ),
        'last_message_delivery_status': last_msg_delivery,
        'created_at': conversation.created_at.isoformat() if conversation.created_at else None,
        'updated_at': conversation.updated_at.isoformat() if conversation.updated_at else None,
    }


class GroupCreateSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=120)
    description = serializers.CharField(max_length=500, required=False, allow_blank=True, default='')
    member_ids = serializers.ListField(
        child=serializers.IntegerField(min_value=1),
        required=False,
        default=list,
    )
    avatar = serializers.CharField(required=False, allow_blank=True, default='')

