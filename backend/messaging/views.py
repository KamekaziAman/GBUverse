from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, status, views
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle

from accounts.models import User
from accounts.serializers import validate_safe_media_url
from notifications.models import Notification
from .models import (
    Conversation,
    ConversationParticipant,
    Message,
    MessageAttachment,
)
from .realtime import broadcast_to_users, broadcast_unread_sync, compute_user_unread_summary
from .security import (
    are_mutual_followers,
    get_block_sets,
    get_mutual_follow_ids,
    is_blocked_between,
    sanitize_message_text,
    validate_uploaded_attachment,
)
from .serializers import (
    GroupCreateSerializer,
    serialize_attachment,
    serialize_conversation,
    serialize_message,
    serialize_user_summary,
)
from .services import (
    create_group_conversation,
    delete_message,
    edit_message,
    get_active_membership,
    get_or_create_direct_conversation,
    mark_conversation_read,
    send_message_to_conversation,
    toggle_reaction,
)


def _display_name(user):
    if not user:
        return 'Campus Member'
    profile = getattr(user, 'profile', None)
    return profile.display_name if profile and profile.display_name else user.username


class UnreadSummaryView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        summary = compute_user_unread_summary(request.user.id)
        notif_unread = Notification.objects.filter(recipient=request.user, is_read=False).exclude(notification_type='message').count()
        return Response({
            'total_unread_messages': summary['total_unread_messages'],
            'unread_conversations_count': summary['unread_conversations_count'],
            'notification_unread_count': notif_unread,
        })


class MessagingUserSearchView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        q = (request.query_params.get('q') or '').strip()
        blocked_by_me, blocked_me = get_block_sets(request.user.id)
        blocked_all = blocked_by_me | blocked_me

        mutual_ids = get_mutual_follow_ids(request.user.id)
        qs = (
            User.objects.filter(is_active=True, is_email_verified=True, id__in=mutual_ids)
            .exclude(id=request.user.id)
            .exclude(id__in=blocked_all)
            .select_related('profile', 'presence')
            .order_by('profile__display_name', 'username')
        )
        if q:
            qs = qs.filter(
                Q(username__icontains=q)
                | Q(roll_number__icontains=q)
                | Q(profile__display_name__icontains=q)
                | Q(profile__department__icontains=q)
            )
        users = list(qs[:25])
        return Response([serialize_user_summary(u, viewer_id=request.user.id, mutual_follow_ids=mutual_ids) for u in users])


class ConversationListView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        filter_mode = (request.query_params.get('filter') or 'all').strip().lower()
        search_q = (request.query_params.get('q') or '').strip().lower()

        memberships = ConversationParticipant.objects.filter(
            user=request.user,
            is_active=True,
            is_hidden=False,
        )
        if filter_mode == 'archived':
            memberships = memberships.filter(is_archived=True)
        else:
            memberships = memberships.filter(is_archived=False)

        conv_ids = list(memberships.values_list('conversation_id', flat=True))
        conversations = (
            Conversation.objects.filter(id__in=conv_ids)
            .prefetch_related('participants__user__profile', 'participants__user__presence')
            .order_by('-last_message_at', '-updated_at')
        )

        if filter_mode == 'groups':
            conversations = conversations.filter(conversation_type=Conversation.TYPE_GROUP)

        block_sets = get_block_sets(request.user.id)
        serialized = [serialize_conversation(c, viewer_id=request.user.id, block_sets=block_sets) for c in conversations]

        if filter_mode == 'unread':
            serialized = [c for c in serialized if c['unread_count'] > 0]

        if search_q:
            serialized = [
                c for c in serialized
                if search_q in (c['title'] or '').lower()
                or search_q in (c['last_message_preview'] or '').lower()
                or (c['other_user'] and (
                    search_q in (c['other_user']['username'] or '').lower()
                    or search_q in (c['other_user']['department'] or '').lower()
                ))
            ]

        summary = compute_user_unread_summary(request.user.id)
        return Response({
            'conversations': serialized,
            'total_unread_messages': summary['total_unread_messages'],
            'unread_conversations_count': summary['unread_conversations_count'],
        })


class DirectConversationInitView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        user_id = request.data.get('user_id')
        username = (request.data.get('username') or '').strip()

        target = None
        if user_id:
            target = User.objects.select_related('profile', 'presence').filter(pk=user_id).first()
        elif username:
            target = User.objects.select_related('profile', 'presence').filter(
                Q(username__iexact=username) | Q(roll_number__iexact=username)
            ).first()

        if not target:
            return Response({'error': 'Target user not found.'}, status=status.HTTP_404_NOT_FOUND)

        conv, created = get_or_create_direct_conversation(request.user, target)
        return Response(
            {
                'conversation': serialize_conversation(conv, viewer_id=request.user.id),
                'created': created,
            },
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


class GroupConversationCreateView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = GroupCreateSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        avatar = serializer.validated_data.get('avatar') or ''
        if avatar:
            try:
                avatar = validate_safe_media_url(avatar, allow_data_image=True)
            except Exception as exc:
                return Response({'error': str(getattr(exc, 'detail', exc))}, status=status.HTTP_400_BAD_REQUEST)

        conv = create_group_conversation(
            creator=request.user,
            title=serializer.validated_data['title'],
            description=serializer.validated_data.get('description', ''),
            member_ids=serializer.validated_data.get('member_ids', []),
            avatar=avatar,
        )
        return Response(
            {'conversation': serialize_conversation(conv, viewer_id=request.user.id)},
            status=status.HTTP_201_CREATED,
        )


class ConversationDetailView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk):
        membership = get_active_membership(pk, request.user.id)
        if not membership:
            return Response({'error': 'Conversation not found or access denied.'}, status=status.HTTP_403_FORBIDDEN)
        return Response(serialize_conversation(membership.conversation, viewer_id=request.user.id))

    def patch(self, request, pk):
        membership = get_active_membership(pk, request.user.id)
        if not membership:
            return Response({'error': 'Conversation not found or access denied.'}, status=status.HTTP_403_FORBIDDEN)
        conv = membership.conversation
        if conv.conversation_type != Conversation.TYPE_GROUP:
            return Response({'error': 'Only group conversations can be edited.'}, status=status.HTTP_400_BAD_REQUEST)
        if membership.role not in {ConversationParticipant.ROLE_OWNER, ConversationParticipant.ROLE_ADMIN}:
            return Response({'error': 'Only group admins can update group details.'}, status=status.HTTP_403_FORBIDDEN)

        if 'title' in request.data:
            new_title = sanitize_message_text(request.data.get('title'), max_length=120)
            if not new_title:
                return Response({'error': 'Group title cannot be empty.'}, status=status.HTTP_400_BAD_REQUEST)
            conv.title = new_title
        if 'description' in request.data:
            conv.description = sanitize_message_text(request.data.get('description'), max_length=500)
        if 'avatar' in request.data:
            avatar = (request.data.get('avatar') or '').strip()
            if avatar:
                avatar = validate_safe_media_url(avatar, allow_data_image=True)
            conv.avatar = avatar
        conv.save()

        active_uids = list(
            ConversationParticipant.objects.filter(conversation=conv, is_active=True).values_list('user_id', flat=True)
        )
        for uid in active_uids:
            broadcast_to_users([uid], 'conversation.updated', {'conversation': serialize_conversation(conv, viewer_id=uid)})
        return Response(serialize_conversation(conv, viewer_id=request.user.id))

    def delete(self, request, pk):
        membership = get_active_membership(pk, request.user.id)
        if not membership:
            return Response({'error': 'Conversation not found or access denied.'}, status=status.HTTP_403_FORBIDDEN)

        conv = membership.conversation
        delete_for_all = (
            conv.conversation_type == Conversation.TYPE_DIRECT
            or membership.role == ConversationParticipant.ROLE_OWNER
        )

        if delete_for_all:
            participant_ids = list(
                ConversationParticipant.objects.filter(conversation=conv, is_active=True).values_list('user_id', flat=True)
            )
            Notification.objects.filter(
                recipient_id__in=participant_ids,
                notification_type='message',
                link_url=f"/messages?c={pk}",
                is_read=False,
            ).update(is_read=True)
            conv.delete()
            broadcast_to_users(participant_ids, 'conversation.removed', {'conversation_id': int(pk)})
            broadcast_unread_sync(participant_ids)
            return Response({'deleted': True, 'deleted_for_all': True, 'conversation_id': int(pk)})

        latest_msg = Message.objects.filter(conversation_id=pk).order_by('-id').first()
        now = timezone.now()
        if latest_msg:
            membership.cleared_before_id = latest_msg.id
            membership.last_read_message = latest_msg
        membership.last_read_at = now
        membership.is_hidden = True
        membership.save(update_fields=['cleared_before_id', 'last_read_message', 'last_read_at', 'is_hidden'])

        Notification.objects.filter(
            recipient=request.user,
            notification_type='message',
            link_url=f"/messages?c={pk}",
            is_read=False,
        ).update(is_read=True)

        broadcast_to_users([request.user.id], 'conversation.removed', {'conversation_id': int(pk)})
        broadcast_unread_sync([request.user.id])
        return Response({'deleted': True, 'deleted_for_all': False, 'conversation_id': int(pk)})


class GroupMemberManageView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        membership = get_active_membership(pk, request.user.id)
        if not membership:
            return Response({'error': 'Conversation not found or access denied.'}, status=status.HTTP_403_FORBIDDEN)
        conv = membership.conversation
        if conv.conversation_type != Conversation.TYPE_GROUP:
            return Response({'error': 'Member management is only available for group chats.'}, status=status.HTTP_400_BAD_REQUEST)

        action = (request.data.get('action') or '').strip().lower()
        actor_name = _display_name(request.user)
        system_texts = []
        removed_user_id = None

        if action == 'leave':
            membership.is_active = False
            membership.left_at = timezone.now()
            membership.save(update_fields=['is_active', 'left_at'])
            removed_user_id = request.user.id
            system_texts.append(f"{actor_name} left the group")

            if membership.role == ConversationParticipant.ROLE_OWNER:
                next_owner = (
                    ConversationParticipant.objects.filter(conversation=conv, is_active=True)
                    .order_by('role', 'joined_at')
                    .first()
                )
                if next_owner:
                    next_owner.role = ConversationParticipant.ROLE_OWNER
                    next_owner.save(update_fields=['role'])
                    system_texts.append(f"{_display_name(next_owner.user)} is now the group owner")

        elif action == 'add':
            if membership.role not in {ConversationParticipant.ROLE_OWNER, ConversationParticipant.ROLE_ADMIN}:
                return Response({'error': 'Only group admins can add members.'}, status=status.HTTP_403_FORBIDDEN)
            raw_ids = request.data.get('user_ids') or []
            if request.data.get('user_id'):
                raw_ids = list(raw_ids) + [request.data.get('user_id')]
            candidate_ids = [int(uid) for uid in raw_ids if uid]
            users_to_add = User.objects.filter(id__in=candidate_ids, is_active=True, is_email_verified=True).select_related('profile')
            added_names = []
            for target_u in users_to_add:
                if is_blocked_between(request.user.id, target_u.id):
                    continue
                if not are_mutual_followers(request.user.id, target_u.id):
                    continue
                part, created = ConversationParticipant.objects.get_or_create(
                    conversation=conv,
                    user=target_u,
                    defaults={'role': ConversationParticipant.ROLE_MEMBER, 'is_active': True},
                )
                if not created and not part.is_active:
                    part.is_active = True
                    part.left_at = None
                    part.role = ConversationParticipant.ROLE_MEMBER
                    part.save(update_fields=['is_active', 'left_at', 'role'])
                    added_names.append(_display_name(target_u))
                elif created:
                    added_names.append(_display_name(target_u))
            if not added_names:
                return Response({'error': 'No eligible new members were added.'}, status=status.HTTP_400_BAD_REQUEST)
            system_texts.append(f"{actor_name} added {', '.join(added_names)}")

        elif action == 'remove':
            target_id = request.data.get('user_id')
            if not target_id:
                return Response({'error': 'user_id is required.'}, status=status.HTTP_400_BAD_REQUEST)
            target_part = ConversationParticipant.objects.filter(
                conversation=conv, user_id=target_id, is_active=True
            ).select_related('user', 'user__profile').first()
            if not target_part:
                return Response({'error': 'Member not found in group.'}, status=status.HTTP_404_NOT_FOUND)
            if target_part.user_id == request.user.id:
                return Response({'error': 'Use action="leave" to leave the group.'}, status=status.HTTP_400_BAD_REQUEST)
            if membership.role == ConversationParticipant.ROLE_MEMBER:
                return Response({'error': 'Only group admins can remove members.'}, status=status.HTTP_403_FORBIDDEN)
            if target_part.role == ConversationParticipant.ROLE_OWNER:
                return Response({'error': 'Cannot remove the group owner.'}, status=status.HTTP_403_FORBIDDEN)
            if target_part.role == ConversationParticipant.ROLE_ADMIN and membership.role != ConversationParticipant.ROLE_OWNER:
                return Response({'error': 'Only the group owner can remove an admin.'}, status=status.HTTP_403_FORBIDDEN)

            target_part.is_active = False
            target_part.left_at = timezone.now()
            target_part.save(update_fields=['is_active', 'left_at'])
            removed_user_id = target_part.user_id
            system_texts.append(f"{actor_name} removed {_display_name(target_part.user)}")

        elif action == 'role':
            if membership.role != ConversationParticipant.ROLE_OWNER:
                return Response({'error': 'Only the group owner can change member roles.'}, status=status.HTTP_403_FORBIDDEN)
            target_id = request.data.get('user_id')
            new_role = (request.data.get('role') or '').strip().lower()
            if new_role not in {ConversationParticipant.ROLE_ADMIN, ConversationParticipant.ROLE_MEMBER}:
                return Response({'error': 'Role must be admin or member.'}, status=status.HTTP_400_BAD_REQUEST)
            target_part = ConversationParticipant.objects.filter(
                conversation=conv, user_id=target_id, is_active=True
            ).select_related('user', 'user__profile').first()
            if not target_part or target_part.user_id == request.user.id:
                return Response({'error': 'Valid target member not found.'}, status=status.HTTP_400_BAD_REQUEST)
            target_part.role = new_role
            target_part.save(update_fields=['role'])
            system_texts.append(f"{actor_name} set {_display_name(target_part.user)} as {new_role}")

        else:
            return Response({'error': 'Invalid action. Use add, remove, role, or leave.'}, status=status.HTTP_400_BAD_REQUEST)

        created_sys_messages = []
        now = timezone.now()
        for txt in system_texts:
            sm = Message.objects.create(
                conversation=conv,
                sender=request.user,
                message_type=Message.TYPE_SYSTEM,
                content=txt,
            )
            created_sys_messages.append(sm)
            conv.last_message_at = sm.created_at
            conv.last_message_preview = txt[:240]
            conv.last_message_sender = request.user
        if created_sys_messages:
            conv.save(update_fields=['last_message_at', 'last_message_preview', 'last_message_sender', 'updated_at'])

        active_participants = list(
            ConversationParticipant.objects.filter(conversation=conv, is_active=True)
            .select_related('user', 'user__profile', 'user__presence')
        )
        active_uids = [p.user_id for p in active_participants]

        for uid in active_uids:
            b_me, b_other = get_block_sets(uid)
            conv_payload = serialize_conversation(conv, viewer_id=uid, block_sets=(b_me, b_other))
            broadcast_to_users([uid], 'conversation.updated', {'conversation': conv_payload})
            for sm in created_sys_messages:
                broadcast_to_users(
                    [uid],
                    'message.new',
                    {
                        'conversation_id': conv.id,
                        'message': serialize_message(sm, viewer_id=uid, active_participants=active_participants, blocked_ids=b_me | b_other),
                        'conversation': conv_payload,
                    },
                )

        if removed_user_id:
            broadcast_to_users([removed_user_id], 'conversation.removed', {'conversation_id': conv.id})
            broadcast_unread_sync([removed_user_id])
        broadcast_unread_sync(active_uids)

        if action == 'leave':
            return Response({'left': True, 'conversation_id': conv.id})
        return Response(serialize_conversation(conv, viewer_id=request.user.id))


class ConversationPreferencesView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        membership = get_active_membership(pk, request.user.id)
        if not membership:
            return Response({'error': 'Conversation not found or access denied.'}, status=status.HTTP_403_FORBIDDEN)

        updated_fields = []
        if 'is_muted' in request.data:
            membership.is_muted = bool(request.data['is_muted'])
            updated_fields.append('is_muted')
        if 'is_archived' in request.data:
            membership.is_archived = bool(request.data['is_archived'])
            updated_fields.append('is_archived')

        if updated_fields:
            membership.save(update_fields=updated_fields)

        conv_payload = serialize_conversation(membership.conversation, viewer_id=request.user.id)
        broadcast_to_users([request.user.id], 'conversation.updated', {'conversation': conv_payload})
        broadcast_unread_sync([request.user.id])
        return Response(conv_payload)


class ConversationMarkReadView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        message_id = request.data.get('message_id')
        membership = mark_conversation_read(request.user, pk, message_id=message_id)
        return Response({
            'conversation_id': int(pk),
            'last_read_message_id': membership.last_read_message_id,
            'last_read_at': membership.last_read_at.isoformat() if membership.last_read_at else None,
        })


class ConversationMessageListCreateView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get_throttles(self):
        if self.request.method == 'POST':
            self.throttle_scope = 'message_send'
            return [ScopedRateThrottle()]
        return super().get_throttles()

    def get(self, request, pk):
        membership = get_active_membership(pk, request.user.id)
        if not membership:
            return Response({'error': 'Conversation not found or access denied.'}, status=status.HTTP_403_FORBIDDEN)

        conv = membership.conversation
        now = timezone.now()
        if not membership.last_delivered_at or membership.last_delivered_at < now:
            membership.last_delivered_at = now
            membership.save(update_fields=['last_delivered_at'])

        active_participants = list(
            ConversationParticipant.objects.filter(conversation=conv, is_active=True)
            .select_related('user', 'user__profile', 'user__presence')
        )
        b_me, b_other = get_block_sets(request.user.id)
        blocked_ids = b_me | b_other

        search_q = (request.query_params.get('q') or '').strip()
        base_qs = (
            Message.objects.filter(conversation=conv)
            .select_related('sender', 'sender__profile', 'sender__presence', 'reply_to', 'reply_to__sender', 'reply_to__sender__profile')
            .prefetch_related('attachments', 'reactions', 'reactions__user', 'reactions__user__profile')
        )
        if membership.cleared_before_id:
            base_qs = base_qs.filter(id__gt=membership.cleared_before_id)

        if search_q:
            matches = list(
                base_qs.filter(is_deleted=False, content__icontains=search_q)
                .order_by('-id')[:40]
            )
            matches.reverse()
            return Response({
                'messages': [
                    serialize_message(m, viewer_id=request.user.id, active_participants=active_participants, blocked_ids=blocked_ids)
                    for m in matches
                ],
                'has_more': False,
                'next_cursor': None,
            })

        try:
            limit = max(1, min(int(request.query_params.get('limit', 30)), 50))
        except (TypeError, ValueError):
            limit = 30

        before = request.query_params.get('before')
        if before:
            try:
                base_qs = base_qs.filter(id__lt=int(before))
            except (TypeError, ValueError):
                return Response({'error': 'Invalid cursor.'}, status=status.HTTP_400_BAD_REQUEST)

        batch = list(base_qs.order_by('-id')[:limit + 1])
        has_more = len(batch) > limit
        if has_more:
            batch = batch[:limit]
        batch.reverse()

        next_cursor = batch[0].id if (has_more and batch) else None
        return Response({
            'messages': [
                serialize_message(m, viewer_id=request.user.id, active_participants=active_participants, blocked_ids=blocked_ids)
                for m in batch
            ],
            'has_more': has_more,
            'next_cursor': next_cursor,
        })

    def post(self, request, pk):
        msg, created = send_message_to_conversation(
            sender=request.user,
            conversation_id=pk,
            content=request.data.get('content', ''),
            reply_to_id=request.data.get('reply_to_id'),
            attachment_ids=request.data.get('attachment_ids') or [],
            client_msg_id=request.data.get('client_msg_id', ''),
        )
        b_me, b_other = get_block_sets(request.user.id)
        return Response(
            serialize_message(msg, viewer_id=request.user.id, blocked_ids=b_me | b_other),
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


class MessageAttachmentUploadView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'message_upload'

    def post(self, request, pk):
        membership = get_active_membership(pk, request.user.id)
        if not membership:
            return Response({'error': 'Conversation not found or access denied.'}, status=status.HTTP_403_FORBIDDEN)

        conv = membership.conversation
        if conv.conversation_type == Conversation.TYPE_DIRECT:
            other = ConversationParticipant.objects.filter(conversation=conv, is_active=True).exclude(user=request.user).first()
            if other and is_blocked_between(request.user.id, other.user_id):
                return Response({'error': 'Cannot upload attachments while blocked.'}, status=status.HTTP_403_FORBIDDEN)
            if not other or not are_mutual_followers(request.user.id, other.user_id):
                return Response({'error': 'You can only message each other while following each other.'}, status=status.HTTP_403_FORBIDDEN)

        upload = request.FILES.get('file')
        kind, file_name, mime_type = validate_uploaded_attachment(upload)

        att = MessageAttachment.objects.create(
            conversation=conv,
            uploader=request.user,
            file=upload,
            file_name=file_name,
            file_size=upload.size,
            mime_type=mime_type,
            attachment_kind=kind,
        )
        return Response(serialize_attachment(att), status=status.HTTP_201_CREATED)


class MessageDetailView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def patch(self, request, pk):
        msg = edit_message(request.user, pk, request.data.get('content', ''))
        b_me, b_other = get_block_sets(request.user.id)
        return Response(serialize_message(msg, viewer_id=request.user.id, blocked_ids=b_me | b_other))

    def delete(self, request, pk):
        msg = delete_message(request.user, pk)
        b_me, b_other = get_block_sets(request.user.id)
        return Response(serialize_message(msg, viewer_id=request.user.id, blocked_ids=b_me | b_other))


class MessageReactionToggleView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        msg, reacted = toggle_reaction(request.user, pk, request.data.get('emoji', ''))
        b_me, b_other = get_block_sets(request.user.id)
        return Response({
            'reacted': reacted,
            'message': serialize_message(msg, viewer_id=request.user.id, blocked_ids=b_me | b_other),
        })

