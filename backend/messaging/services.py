from django.db import IntegrityError, transaction
from django.db.models import Q
from django.utils import timezone
from rest_framework.exceptions import PermissionDenied, ValidationError

from accounts.models import User
from notifications.models import Notification
from .models import (
    Conversation,
    ConversationParticipant,
    Message,
    MessageAttachment,
    MessageReaction,
    UserPresence,
)
from .realtime import broadcast_to_users, broadcast_unread_sync
from .security import are_mutual_followers, get_block_sets, is_blocked_between, sanitize_emoji, sanitize_message_text
from .serializers import serialize_conversation, serialize_message


def _display_name(user):
    if not user:
        return 'Campus Member'
    profile = getattr(user, 'profile', None)
    return (profile.display_name if profile and profile.display_name else user.username)


def _preview_for_message(content, attachments):
    if content:
        return content[:240]
    if attachments:
        first = attachments[0]
        if first.attachment_kind == MessageAttachment.KIND_IMAGE:
            return '📷 Photo' if len(attachments) == 1 else f'📷 {len(attachments)} photos'
        return f'📎 {first.file_name}'[:240]
    return ''


def get_active_membership(conversation_id, user_id):
    return (
        ConversationParticipant.objects.filter(
            conversation_id=conversation_id,
            user_id=user_id,
            is_active=True,
        )
        .select_related('conversation')
        .first()
    )


def get_or_create_direct_conversation(user, target_user):
    if not target_user or target_user.id == user.id:
        raise ValidationError("You cannot start a conversation with yourself.")

    if not target_user.is_active or not target_user.is_email_verified:
        raise ValidationError("Target user is not available for messaging.")

    if is_blocked_between(user.id, target_user.id):
        raise PermissionDenied("Messaging is unavailable because one of you has blocked the other.")

    if not are_mutual_followers(user.id, target_user.id):
        raise PermissionDenied("You can only message users when you follow each other.")

    direct_key = Conversation.make_direct_key(user.id, target_user.id)

    with transaction.atomic():
        conv = Conversation.objects.filter(direct_key=direct_key).first()
        created = False
        if not conv:
            try:
                conv = Conversation.objects.create(
                    conversation_type=Conversation.TYPE_DIRECT,
                    direct_key=direct_key,
                    created_by=user,
                )
                created = True
            except IntegrityError:
                conv = Conversation.objects.get(direct_key=direct_key)

        for participant_user in (user, target_user):
            part, p_created = ConversationParticipant.objects.get_or_create(
                conversation=conv,
                user=participant_user,
                defaults={'role': ConversationParticipant.ROLE_MEMBER, 'is_active': True},
            )
            if not p_created and not part.is_active:
                part.is_active = True
                part.left_at = None
                part.save(update_fields=['is_active', 'left_at'])
            elif not p_created and participant_user.id == user.id and (part.is_archived or part.is_hidden):
                part.is_archived = False
                part.is_hidden = False
                part.save(update_fields=['is_archived', 'is_hidden'])

    if created:
        for uid in (user.id, target_user.id):
            payload = serialize_conversation(conv, viewer_id=uid)
            broadcast_to_users([uid], 'conversation.created', {'conversation': payload})

    return conv, created


def create_group_conversation(creator, title, description='', member_ids=None, avatar=''):
    clean_title = sanitize_message_text(title, max_length=120)
    if not clean_title:
        raise ValidationError("Group title is required.")
    clean_desc = sanitize_message_text(description, max_length=500)

    blocked_by_me, blocked_me = get_block_sets(creator.id)
    blocked_all = blocked_by_me | blocked_me

    candidate_ids = [
        int(mid)
        for mid in (member_ids or [])
        if int(mid) != creator.id and int(mid) not in blocked_all and are_mutual_followers(creator.id, int(mid))
    ]
    valid_members = list(
        User.objects.filter(
            id__in=candidate_ids,
            is_active=True,
            is_email_verified=True,
        ).select_related('profile')
    )

    if not valid_members:
        raise ValidationError("Select at least one mutual follower (who follows you back) to create a group.")

    now = timezone.now()
    with transaction.atomic():
        conv = Conversation.objects.create(
            conversation_type=Conversation.TYPE_GROUP,
            title=clean_title,
            description=clean_desc,
            avatar=avatar or '',
            created_by=creator,
            last_message_at=now,
            last_message_preview=f"{_display_name(creator)} created the group",
            last_message_sender=creator,
        )
        ConversationParticipant.objects.create(
            conversation=conv,
            user=creator,
            role=ConversationParticipant.ROLE_OWNER,
            is_active=True,
            last_read_at=now,
            last_delivered_at=now,
        )
        for member in valid_members:
            ConversationParticipant.objects.create(
                conversation=conv,
                user=member,
                role=ConversationParticipant.ROLE_MEMBER,
                is_active=True,
                last_delivered_at=now,
            )

        sys_msg = Message.objects.create(
            conversation=conv,
            sender=creator,
            message_type=Message.TYPE_SYSTEM,
            content=f"{_display_name(creator)} created group \"{clean_title}\"",
        )
        ConversationParticipant.objects.filter(conversation=conv, user=creator).update(last_read_message=sys_msg)

    all_ids = [creator.id] + [m.id for m in valid_members]
    for uid in all_ids:
        conv_payload = serialize_conversation(conv, viewer_id=uid)
        broadcast_to_users([uid], 'conversation.created', {'conversation': conv_payload})
    broadcast_unread_sync(all_ids)
    return conv


def send_message_to_conversation(
    sender,
    conversation_id,
    content='',
    reply_to_id=None,
    attachment_ids=None,
    client_msg_id='',
):
    membership = get_active_membership(conversation_id, sender.id)
    if not membership:
        raise PermissionDenied("You are not a participant in this conversation.")

    conv = membership.conversation
    clean_content = sanitize_message_text(content)
    clean_client_id = str(client_msg_id or '').strip()[:64]
    attachment_ids = [int(aid) for aid in (attachment_ids or []) if aid]

    if not clean_content and not attachment_ids:
        raise ValidationError("Message must contain text or at least one attachment.")

    # Check direct-message block status
    active_participants = list(
        ConversationParticipant.objects.filter(
            conversation_id=conv.id,
            is_active=True,
        ).select_related('user', 'user__profile', 'user__presence')
    )
    if conv.conversation_type == Conversation.TYPE_DIRECT:
        other = next((p for p in active_participants if p.user_id != sender.id), None)
        if not other or is_blocked_between(sender.id, other.user_id):
            raise PermissionDenied("Messaging is unavailable because one of you has blocked the other.")
        if not are_mutual_followers(sender.id, other.user_id):
            raise PermissionDenied("You can only message each other while following each other.")

    # Idempotency check for client_msg_id
    if clean_client_id:
        existing = (
            Message.objects.filter(
                conversation_id=conv.id,
                sender_id=sender.id,
                client_msg_id=clean_client_id,
            )
            .select_related('sender', 'sender__profile', 'reply_to', 'reply_to__sender', 'reply_to__sender__profile')
            .prefetch_related('attachments', 'reactions', 'reactions__user', 'reactions__user__profile')
            .first()
        )
        if existing:
            return existing, False

    reply_to = None
    if reply_to_id:
        reply_to = Message.objects.filter(pk=reply_to_id, conversation_id=conv.id).first()
        if not reply_to:
            raise ValidationError("Replied message was not found in this conversation.")

    attachments = []
    if attachment_ids:
        attachments = list(
            MessageAttachment.objects.filter(
                id__in=attachment_ids,
                conversation_id=conv.id,
                uploader_id=sender.id,
                message__isnull=True,
            )
        )
        if len(attachments) != len(set(attachment_ids)):
            raise ValidationError("One or more attachments are invalid or already used.")

    msg_type = Message.TYPE_TEXT
    if attachments and not clean_content:
        msg_type = (
            Message.TYPE_IMAGE
            if all(a.attachment_kind == MessageAttachment.KIND_IMAGE for a in attachments)
            else Message.TYPE_FILE
        )

    now = timezone.now()
    preview = _preview_for_message(clean_content, attachments)

    with transaction.atomic():
        msg = Message.objects.create(
            conversation=conv,
            sender=sender,
            client_msg_id=clean_client_id,
            message_type=msg_type,
            content=clean_content,
            reply_to=reply_to,
        )
        if attachments:
            MessageAttachment.objects.filter(id__in=[a.id for a in attachments]).update(message=msg)

        conv.last_message_at = msg.created_at
        conv.last_message_preview = preview
        conv.last_message_sender = sender
        conv.save(update_fields=['last_message_at', 'last_message_preview', 'last_message_sender', 'updated_at'])

        # Sender has read & delivered their own message; unarchive/unhide conversation if needed
        membership.last_read_message = msg
        membership.last_read_at = now
        membership.last_delivered_at = now
        membership.is_archived = False
        membership.is_hidden = False
        membership.save(update_fields=['last_read_message', 'last_read_at', 'last_delivered_at', 'is_archived', 'is_hidden'])

        # Auto-mark delivered for recipients who are currently online, and unarchive/unhide direct chats
        online_recipient_ids = list(
            UserPresence.objects.filter(
                user_id__in=[p.user_id for p in active_participants if p.user_id != sender.id],
                is_online=True,
            ).values_list('user_id', flat=True)
        )
        if online_recipient_ids:
            ConversationParticipant.objects.filter(
                conversation_id=conv.id,
                user_id__in=online_recipient_ids,
            ).update(last_delivered_at=now)
        ConversationParticipant.objects.filter(
            conversation_id=conv.id,
        ).exclude(user_id=sender.id).filter(Q(is_archived=True) | Q(is_hidden=True)).update(
            is_archived=False,
            is_hidden=False,
        )

    # Reload with prefetch for serialization
    msg = (
        Message.objects.filter(pk=msg.id)
        .select_related('sender', 'sender__profile', 'sender__presence', 'reply_to', 'reply_to__sender', 'reply_to__sender__profile')
        .prefetch_related('attachments', 'reactions', 'reactions__user', 'reactions__user__profile')
        .first()
    )
    active_participants = list(
        ConversationParticipant.objects.filter(
            conversation_id=conv.id,
            is_active=True,
        ).select_related('user', 'user__profile', 'user__presence')
    )

    recipient_ids = [p.user_id for p in active_participants if p.user_id != sender.id]

    # Broadcast real-time events to every active participant
    all_uids = [p.user_id for p in active_participants]
    for uid in all_uids:
        b_me, b_other = get_block_sets(uid)
        msg_payload = serialize_message(
            msg,
            viewer_id=uid,
            active_participants=active_participants,
            blocked_ids=b_me | b_other,
        )
        conv_payload = serialize_conversation(conv, viewer_id=uid, block_sets=(b_me, b_other))
        broadcast_to_users(
            [uid],
            'message.new',
            {
                'conversation_id': conv.id,
                'message': msg_payload,
                'conversation': conv_payload,
            },
        )
    broadcast_unread_sync(all_uids)
    return msg, True


def mark_conversation_read(user, conversation_id, message_id=None):
    membership = get_active_membership(conversation_id, user.id)
    if not membership:
        raise PermissionDenied("You are not a participant in this conversation.")

    conv = membership.conversation
    if message_id:
        target_msg = Message.objects.filter(pk=message_id, conversation_id=conv.id).order_by('-id').first()
    else:
        target_msg = Message.objects.filter(conversation_id=conv.id).order_by('-id').first()

    now = timezone.now()
    changed = False

    if target_msg:
        if not membership.last_read_message_id or target_msg.id > membership.last_read_message_id:
            membership.last_read_message = target_msg
            changed = True
    if not membership.last_read_at or changed:
        membership.last_read_at = now
    if not membership.last_delivered_at or membership.last_delivered_at < now:
        membership.last_delivered_at = now
    membership.save(update_fields=['last_read_message', 'last_read_at', 'last_delivered_at'])

    # Clear unread message notifications for this conversation
    Notification.objects.filter(
        recipient=user,
        notification_type='message',
        link_url=f"/messages?c={conv.id}",
        is_read=False,
    ).update(is_read=True)

    participant_ids = list(
        ConversationParticipant.objects.filter(
            conversation_id=conv.id,
            is_active=True,
        ).values_list('user_id', flat=True)
    )

    broadcast_to_users(
        participant_ids,
        'read.receipt',
        {
            'conversation_id': conv.id,
            'user_id': user.id,
            'last_read_message_id': membership.last_read_message_id,
            'last_read_at': membership.last_read_at.isoformat() if membership.last_read_at else None,
        },
    )
    broadcast_unread_sync([user.id])
    return membership


def edit_message(user, message_id, new_content):
    msg = (
        Message.objects.filter(pk=message_id)
        .select_related('conversation', 'sender', 'sender__profile', 'reply_to', 'reply_to__sender', 'reply_to__sender__profile')
        .prefetch_related('attachments', 'reactions', 'reactions__user', 'reactions__user__profile')
        .first()
    )
    if not msg:
        raise ValidationError("Message not found.")
    membership = get_active_membership(msg.conversation_id, user.id)
    if not membership:
        raise PermissionDenied("You are not a participant in this conversation.")
    if msg.sender_id != user.id:
        raise PermissionDenied("You can only edit your own messages.")
    if msg.is_deleted or msg.message_type == Message.TYPE_SYSTEM:
        raise ValidationError("This message cannot be edited.")

    clean_content = sanitize_message_text(new_content)
    if not clean_content:
        raise ValidationError("Edited message cannot be empty.")

    now = timezone.now()
    msg.content = clean_content
    msg.is_edited = True
    msg.edited_at = now
    msg.save(update_fields=['content', 'is_edited', 'edited_at', 'updated_at'])

    latest = Message.objects.filter(conversation_id=msg.conversation_id).order_by('-id').first()
    if latest and latest.id == msg.id:
        msg.conversation.last_message_preview = clean_content[:240]
        msg.conversation.save(update_fields=['last_message_preview', 'updated_at'])

    active_participants = list(
        ConversationParticipant.objects.filter(
            conversation_id=msg.conversation_id,
            is_active=True,
        ).select_related('user', 'user__profile', 'user__presence')
    )
    for p in active_participants:
        b_me, b_other = get_block_sets(p.user_id)
        broadcast_to_users(
            [p.user_id],
            'message.updated',
            {
                'conversation_id': msg.conversation_id,
                'message': serialize_message(msg, viewer_id=p.user_id, active_participants=active_participants, blocked_ids=b_me | b_other),
                'last_message_preview': msg.conversation.last_message_preview,
            },
        )
    return msg


def delete_message(user, message_id):
    msg = (
        Message.objects.filter(pk=message_id)
        .select_related('conversation', 'sender', 'sender__profile', 'reply_to', 'reply_to__sender', 'reply_to__sender__profile')
        .prefetch_related('attachments', 'reactions', 'reactions__user', 'reactions__user__profile')
        .first()
    )
    if not msg:
        raise ValidationError("Message not found.")
    membership = get_active_membership(msg.conversation_id, user.id)
    if not membership:
        raise PermissionDenied("You are not a participant in this conversation.")

    can_delete = (
        msg.sender_id == user.id
        or (
            msg.conversation.conversation_type == Conversation.TYPE_GROUP
            and membership.role in {ConversationParticipant.ROLE_OWNER, ConversationParticipant.ROLE_ADMIN}
        )
    )
    if not can_delete:
        raise PermissionDenied("You do not have permission to delete this message.")

    if not msg.is_deleted:
        msg.is_deleted = True
        msg.deleted_at = timezone.now()
        msg.deleted_by = user
        msg.content = ''
        msg.save(update_fields=['is_deleted', 'deleted_at', 'deleted_by', 'content', 'updated_at'])

        latest = Message.objects.filter(conversation_id=msg.conversation_id).order_by('-id').first()
        if latest and latest.id == msg.id:
            msg.conversation.last_message_preview = 'This message was deleted'
            msg.conversation.save(update_fields=['last_message_preview', 'updated_at'])

    active_participants = list(
        ConversationParticipant.objects.filter(
            conversation_id=msg.conversation_id,
            is_active=True,
        ).select_related('user', 'user__profile', 'user__presence')
    )
    uids = [p.user_id for p in active_participants]
    for p in active_participants:
        b_me, b_other = get_block_sets(p.user_id)
        broadcast_to_users(
            [p.user_id],
            'message.deleted',
            {
                'conversation_id': msg.conversation_id,
                'message': serialize_message(msg, viewer_id=p.user_id, active_participants=active_participants, blocked_ids=b_me | b_other),
                'last_message_preview': msg.conversation.last_message_preview,
            },
        )
    broadcast_unread_sync(uids)
    return msg


def toggle_reaction(user, message_id, raw_emoji):
    emoji = sanitize_emoji(raw_emoji)
    msg = (
        Message.objects.filter(pk=message_id)
        .select_related('conversation', 'sender', 'sender__profile', 'reply_to', 'reply_to__sender', 'reply_to__sender__profile')
        .prefetch_related('attachments', 'reactions', 'reactions__user', 'reactions__user__profile')
        .first()
    )
    if not msg:
        raise ValidationError("Message not found.")
    membership = get_active_membership(msg.conversation_id, user.id)
    if not membership:
        raise PermissionDenied("You are not a participant in this conversation.")
    if msg.is_deleted or msg.message_type == Message.TYPE_SYSTEM:
        raise ValidationError("Cannot react to this message.")

    if msg.conversation.conversation_type == Conversation.TYPE_DIRECT:
        other_part = ConversationParticipant.objects.filter(conversation_id=msg.conversation_id).exclude(user_id=user.id).first()
        if other_part and is_blocked_between(user.id, other_part.user_id):
            raise PermissionDenied("Cannot react while blocked.")

    existing = MessageReaction.objects.filter(message=msg, user=user, emoji=emoji).first()
    if existing:
        existing.delete()
        reacted = False
    else:
        MessageReaction.objects.create(message=msg, user=user, emoji=emoji)
        reacted = True

    msg = (
        Message.objects.filter(pk=msg.id)
        .select_related('conversation', 'sender', 'sender__profile', 'reply_to', 'reply_to__sender', 'reply_to__sender__profile')
        .prefetch_related('attachments', 'reactions', 'reactions__user', 'reactions__user__profile')
        .first()
    )
    active_participants = list(
        ConversationParticipant.objects.filter(
            conversation_id=msg.conversation_id,
            is_active=True,
        ).select_related('user', 'user__profile', 'user__presence')
    )
    for p in active_participants:
        b_me, b_other = get_block_sets(p.user_id)
        broadcast_to_users(
            [p.user_id],
            'message.reaction',
            {
                'conversation_id': msg.conversation_id,
                'message_id': msg.id,
                'message': serialize_message(msg, viewer_id=p.user_id, active_participants=active_participants, blocked_ids=b_me | b_other),
            },
        )
    return msg, reacted

