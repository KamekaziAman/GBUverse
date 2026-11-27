import json
from channels.db import database_sync_to_async
from channels.generic.websocket import AsyncWebsocketConsumer
from django.db import transaction
from django.db.models import F
from django.utils import timezone

from .models import Conversation, ConversationParticipant, UserPresence
from .realtime import broadcast_to_users, compute_user_unread_summary, user_group_name
from .security import is_blocked_between
from .services import mark_conversation_read, send_message_to_conversation


@database_sync_to_async
def _on_user_connect(user_id):
    now = timezone.now()
    with transaction.atomic():
        presence, _ = UserPresence.objects.get_or_create(
            user_id=user_id,
            defaults={'is_online': True, 'last_seen_at': now, 'active_connections': 0},
        )
        UserPresence.objects.filter(pk=presence.pk).update(
            active_connections=F('active_connections') + 1,
            is_online=True,
            last_seen_at=now,
        )
        # Mark all active conversations as delivered now that user connected
        active_conv_ids = list(
            ConversationParticipant.objects.filter(user_id=user_id, is_active=True)
            .values_list('conversation_id', flat=True)
        )
        if active_conv_ids:
            ConversationParticipant.objects.filter(
                conversation_id__in=active_conv_ids,
                user_id=user_id,
            ).update(last_delivered_at=now)

    peer_ids = list(
        ConversationParticipant.objects.filter(
            conversation_id__in=active_conv_ids,
            is_active=True,
        )
        .exclude(user_id=user_id)
        .values_list('user_id', flat=True)
        .distinct()
    )
    visible_peers = [pid for pid in peer_ids if not is_blocked_between(user_id, pid)]
    summary = compute_user_unread_summary(user_id)
    from notifications.models import Notification
    notif_unread = Notification.objects.filter(recipient_id=user_id, is_read=False).count()
    return visible_peers, active_conv_ids, now.isoformat(), summary, notif_unread


@database_sync_to_async
def _on_user_disconnect(user_id):
    now = timezone.now()
    went_offline = False
    with transaction.atomic():
        presence = UserPresence.objects.select_for_update().filter(user_id=user_id).first()
        if presence:
            new_count = max(0, presence.active_connections - 1)
            presence.active_connections = new_count
            presence.is_online = new_count > 0
            presence.last_seen_at = now
            presence.save(update_fields=['active_connections', 'is_online', 'last_seen_at', 'updated_at'])
            went_offline = not presence.is_online

    if not went_offline:
        return [], now.isoformat()

    active_conv_ids = list(
        ConversationParticipant.objects.filter(user_id=user_id, is_active=True)
        .values_list('conversation_id', flat=True)
    )
    peer_ids = list(
        ConversationParticipant.objects.filter(
            conversation_id__in=active_conv_ids,
            is_active=True,
        )
        .exclude(user_id=user_id)
        .values_list('user_id', flat=True)
        .distinct()
    )
    visible_peers = [pid for pid in peer_ids if not is_blocked_between(user_id, pid)]
    return visible_peers, now.isoformat()


@database_sync_to_async
def _touch_presence(user_id):
    UserPresence.objects.filter(user_id=user_id).update(last_seen_at=timezone.now(), is_online=True)


@database_sync_to_async
def _get_typing_recipients(user_id, conversation_id):
    membership = (
        ConversationParticipant.objects.filter(
            conversation_id=conversation_id,
            user_id=user_id,
            is_active=True,
        )
        .select_related('conversation')
        .first()
    )
    if not membership:
        return None
    others = list(
        ConversationParticipant.objects.filter(
            conversation_id=conversation_id,
            is_active=True,
        )
        .exclude(user_id=user_id)
        .values_list('user_id', flat=True)
    )
    if membership.conversation.conversation_type == Conversation.TYPE_DIRECT:
        others = [uid for uid in others if not is_blocked_between(user_id, uid)]
    return others


@database_sync_to_async
def _ws_mark_read(user, conversation_id, message_id=None):
    return mark_conversation_read(user, conversation_id, message_id=message_id)


@database_sync_to_async
def _ws_send_message(user, data):
    return send_message_to_conversation(
        sender=user,
        conversation_id=data.get('conversation_id'),
        content=data.get('content', ''),
        reply_to_id=data.get('reply_to_id'),
        attachment_ids=data.get('attachment_ids') or [],
        client_msg_id=data.get('client_msg_id', ''),
    )


class MessagingConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        user = self.scope.get('user')
        if not user or not user.is_authenticated:
            await self.close(code=4001)
            return

        self.user = user
        self.group_name = user_group_name(user.id)

        await self.channel_layer.group_add(self.group_name, self.channel_name)
        await self.accept()

        visible_peers, active_conv_ids, now_iso, summary, notif_unread = await _on_user_connect(user.id)

        await self.send(text_data=json.dumps({
            'type': 'connection.ready',
            'payload': {
                'user_id': user.id,
                'total_unread_messages': summary['total_unread_messages'],
                'unread_conversations_count': summary['unread_conversations_count'],
                'notification_unread_count': notif_unread,
            },
        }))

        if visible_peers:
            await self._broadcast_presence(visible_peers, True, now_iso)
            for conv_id in active_conv_ids:
                await self._broadcast_to_peers(
                    visible_peers,
                    'delivery.receipt',
                    {
                        'conversation_id': conv_id,
                        'user_id': user.id,
                        'delivered_at': now_iso,
                    },
                )

    async def disconnect(self, close_code):
        if hasattr(self, 'group_name'):
            await self.channel_layer.group_discard(self.group_name, self.channel_name)
        if hasattr(self, 'user') and self.user.is_authenticated:
            visible_peers, now_iso = await _on_user_disconnect(self.user.id)
            if visible_peers:
                await self._broadcast_presence(visible_peers, False, now_iso)

    async def receive(self, text_data=None, bytes_data=None):
        if not text_data:
            return
        try:
            data = json.loads(text_data)
        except json.JSONDecodeError:
            await self.send(text_data=json.dumps({'type': 'error', 'payload': {'message': 'Invalid JSON payload.'}}))
            return

        action = data.get('type')
        if action == 'ping':
            await _touch_presence(self.user.id)
            await self.send(text_data=json.dumps({'type': 'pong', 'payload': {'ts': timezone.now().isoformat()}}))
            return

        if action in ('typing.start', 'typing.stop'):
            conv_id = data.get('conversation_id')
            if not conv_id:
                return
            recipients = await _get_typing_recipients(self.user.id, conv_id)
            if recipients:
                profile = getattr(self.user, 'profile', None)
                display_name = profile.display_name if profile and profile.display_name else self.user.username
                await self._broadcast_to_peers(
                    recipients,
                    'typing.update',
                    {
                        'conversation_id': int(conv_id),
                        'user_id': self.user.id,
                        'username': self.user.username,
                        'display_name': display_name,
                        'is_typing': action == 'typing.start',
                    },
                )
            return

        if action == 'conversation.read':
            conv_id = data.get('conversation_id')
            msg_id = data.get('message_id')
            if conv_id:
                try:
                    await _ws_mark_read(self.user, conv_id, msg_id)
                except Exception as exc:
                    await self.send(text_data=json.dumps({'type': 'error', 'payload': {'message': str(exc)}}))
            return

        if action == 'message.send':
            try:
                await _ws_send_message(self.user, data)
            except Exception as exc:
                await self.send(text_data=json.dumps({
                    'type': 'message.error',
                    'payload': {
                        'client_msg_id': data.get('client_msg_id', ''),
                        'message': str(getattr(exc, 'detail', exc)),
                    },
                }))

    async def messaging_event(self, event):
        await self.send(text_data=json.dumps({
            'type': event['event_type'],
            'payload': event['payload'],
        }))

    async def _broadcast_presence(self, peer_ids, is_online, last_seen_at):
        await self._broadcast_to_peers(
            peer_ids,
            'presence.update',
            {
                'user_id': self.user.id,
                'username': self.user.username,
                'is_online': is_online,
                'last_seen_at': last_seen_at,
            },
        )

    async def _broadcast_to_peers(self, peer_ids, event_type, payload):
        for pid in set(peer_ids):
            await self.channel_layer.group_send(
                user_group_name(pid),
                {
                    'type': 'messaging.event',
                    'event_type': event_type,
                    'payload': payload,
                },
            )

