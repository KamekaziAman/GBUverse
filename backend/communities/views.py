import os
import uuid
from pathlib import Path

from django.conf import settings
from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from django.core.paginator import Paginator
from django.db.models import Count, Q
from django.shortcuts import get_object_or_404
from django.utils.text import slugify
from rest_framework import permissions, status, views
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response

from accounts.models import User
from moderation.models import ContentReport
from notifications.models import Notification
from posts.models import Post
from posts.serializers import PostSerializer
from .models import Community, CommunityInvite, CommunityMember, CommunityModerationLog
from .serializers import (
    CommunityMemberSerializer,
    CommunityModerationLogSerializer,
    CommunitySerializer,
)

ROLE_RANK = {'member': 1, 'moderator': 2, 'admin': 3, 'owner': 4}
ALLOWED_IMAGE_EXTS = {'.jpg', '.jpeg', '.png', '.webp', '.gif'}
ALLOWED_DOC_EXTS = {'.pdf', '.doc', '.docx', '.ppt', '.pptx', '.txt', '.xlsx', '.csv'}


def _resolve_community(identifier):
    if str(identifier).isdigit():
        obj = Community.objects.filter(pk=int(identifier)).first()
        if obj:
            return obj
    return get_object_or_404(Community, slug=str(identifier))


def _get_active_role(community, user):
    if not community or not user or not user.is_authenticated:
        return None
    if community.owner_id == user.id:
        return 'owner'
    member = CommunityMember.objects.filter(community=community, user=user, status='active').first()
    return member.role if member else None


def _sync_members_count(community):
    count = CommunityMember.objects.filter(community=community, status='active').count()
    if community.members_count != count:
        community.members_count = count
        community.save(update_fields=['members_count'])
    return count


def _notify_moderators(community, sender, title, message):
    mod_ids = list(
        CommunityMember.objects.filter(
            community=community,
            status='active',
            is_muted=False,
            role__in=['owner', 'admin', 'moderator'],
        ).exclude(user=sender).values_list('user_id', flat=True)
    )
    if community.owner_id and community.owner_id != sender.id and community.owner_id not in mod_ids:
        mod_ids.append(community.owner_id)
    if mod_ids:
        Notification.objects.bulk_create([
            Notification(
                recipient_id=uid,
                sender=sender,
                notification_type='community',
                title=title,
                message=message,
                link_url=f"/communities/{community.slug or community.id}",
            )
            for uid in mod_ids
        ])


class CommunityListCreateView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        category = (request.query_params.get('category') or '').strip().lower()
        search = (request.query_params.get('search') or '').strip()
        sort = (request.query_params.get('sort') or 'trending').strip().lower()

        queryset = Community.objects.annotate(
            active_members_count=Count('memberships', filter=Q(memberships__status='active'), distinct=True),
            posts_total=Count('posts', distinct=True),
        )

        if category == 'joined':
            queryset = queryset.filter(memberships__user=request.user, memberships__status='active')
        elif category and category != 'all':
            queryset = queryset.filter(category=category)

        if search:
            queryset = queryset.filter(
                Q(name__icontains=search) | Q(description__icontains=search) | Q(tags__icontains=search)
            )

        if sort == 'recent':
            queryset = queryset.order_by('-created_at')
        elif sort == 'members':
            queryset = queryset.order_by('-active_members_count', '-created_at')
        else:
            queryset = queryset.order_by('-active_members_count', '-posts_total', '-created_at')

        serializer = CommunitySerializer(queryset.distinct(), many=True, context={'request': request})
        return Response(serializer.data)

    def post(self, request):
        data = request.data.copy()
        name = str(data.get('name') or '').strip()
        if not name:
            return Response({'name': ['Community name is required.']}, status=status.HTTP_400_BAD_REQUEST)

        base_slug = slugify(name) or 'community'
        slug = base_slug
        idx = 1
        while Community.objects.filter(slug=slug).exists():
            slug = f"{base_slug}-{idx}"
            idx += 1

        serializer = CommunitySerializer(data=data, context={'request': request})
        if serializer.is_valid():
            community = serializer.save(creator=request.user, owner=request.user, slug=slug, members_count=1)
            CommunityMember.objects.create(
                community=community,
                user=request.user,
                role='owner',
                status='active',
            )
            return Response(CommunitySerializer(community, context={'request': request}).data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class SuggestedCommunitiesView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        communities = Community.objects.annotate(
            active_members_count=Count('memberships', filter=Q(memberships__status='active'), distinct=True)
        ).order_by('-active_members_count', '-created_at')[:5]
        serializer = CommunitySerializer(communities, many=True, context={'request': request})
        return Response(serializer.data)


class CommunityDetailView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, identifier):
        community = _resolve_community(identifier)
        return Response(CommunitySerializer(community, context={'request': request}).data)

    def patch(self, request, identifier):
        community = _resolve_community(identifier)
        role = _get_active_role(community, request.user)
        if role not in {'owner', 'admin'} and request.user.role != 'admin':
            return Response({'error': 'Only community owners or admins can edit settings.'}, status=status.HTTP_403_FORBIDDEN)

        serializer = CommunitySerializer(community, data=request.data, partial=True, context={'request': request})
        if serializer.is_valid():
            updated = serializer.save()
            CommunityModerationLog.objects.create(
                community=updated,
                actor=request.user,
                action='edit_community',
                details='Updated community profile or settings',
            )
            return Response(CommunitySerializer(updated, context={'request': request}).data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    def delete(self, request, identifier):
        community = _resolve_community(identifier)
        role = _get_active_role(community, request.user)
        if role != 'owner' and request.user.role != 'admin':
            return Response({'error': 'Only the community owner can delete this community.'}, status=status.HTTP_403_FORBIDDEN)
        community.delete()
        return Response({'message': 'Community deleted successfully.'}, status=status.HTTP_204_NO_CONTENT)


class ToggleJoinCommunityView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, identifier):
        community = _resolve_community(identifier)
        member = CommunityMember.objects.filter(community=community, user=request.user).first()

        if member:
            if member.status == 'banned':
                return Response({'error': 'You are banned from this community.'}, status=status.HTTP_403_FORBIDDEN)
            if member.status == 'pending':
                member.delete()
                return Response({
                    'joined': False,
                    'status': 'none',
                    'members_count': _sync_members_count(community),
                    'message': 'Membership request cancelled.',
                })
            if community.owner_id == request.user.id or member.role == 'owner':
                return Response(
                    {'error': 'Transfer ownership or delete the community before leaving.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            member.delete()
            return Response({
                'joined': False,
                'status': 'none',
                'members_count': _sync_members_count(community),
                'message': f'Left {community.name}.',
            })

        if community.privacy == 'private':
            CommunityMember.objects.create(
                community=community,
                user=request.user,
                role='member',
                status='pending',
            )
            sender_name = request.user.profile.display_name if hasattr(request.user, 'profile') and request.user.profile.display_name else request.user.username
            _notify_moderators(
                community,
                request.user,
                f'Join Request: {community.name}',
                f'{sender_name} requested to join {community.name}.',
            )
            return Response({
                'joined': False,
                'status': 'pending',
                'members_count': _sync_members_count(community),
                'message': 'Membership request sent for approval.',
            })

        CommunityMember.objects.create(
            community=community,
            user=request.user,
            role='member',
            status='active',
        )
        return Response({
            'joined': True,
            'status': 'active',
            'members_count': _sync_members_count(community),
            'message': f'Joined {community.name}.',
        })


class ToggleMuteCommunityView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, identifier):
        community = _resolve_community(identifier)
        member = CommunityMember.objects.filter(community=community, user=request.user, status='active').first()
        if not member:
            return Response({'error': 'Join the community first to manage notifications.'}, status=status.HTTP_400_BAD_REQUEST)
        member.is_muted = not member.is_muted
        member.save(update_fields=['is_muted', 'updated_at'])
        return Response({'is_muted': member.is_muted})


class CommunityMembersView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, identifier):
        community = _resolve_community(identifier)
        caller_role = _get_active_role(community, request.user)
        if community.privacy == 'private' and not caller_role and request.user.role != 'admin':
            return Response({'error': 'Join this private community to view members.'}, status=status.HTTP_403_FORBIDDEN)

        active_qs = CommunityMember.objects.filter(community=community, status='active').select_related('user', 'user__profile')
        data = {
            'members': CommunityMemberSerializer(active_qs, many=True).data,
            'pending_requests': [],
            'banned_members': [],
        }
        if caller_role in {'owner', 'admin', 'moderator'} or request.user.role == 'admin':
            pending_qs = CommunityMember.objects.filter(community=community, status='pending').select_related('user', 'user__profile')
            banned_qs = CommunityMember.objects.filter(community=community, status='banned').select_related('user', 'user__profile')
            data['pending_requests'] = CommunityMemberSerializer(pending_qs, many=True).data
            data['banned_members'] = CommunityMemberSerializer(banned_qs, many=True).data
        return Response(data)


class CommunityMemberActionView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, identifier, user_id):
        community = _resolve_community(identifier)
        caller_role = _get_active_role(community, request.user)
        if caller_role not in {'owner', 'admin', 'moderator'} and request.user.role != 'admin':
            return Response({'error': 'Insufficient permissions.'}, status=status.HTTP_403_FORBIDDEN)

        action = str(request.data.get('action') or '').strip().lower()
        target_member = get_object_or_404(CommunityMember, community=community, user_id=user_id)
        target_user = target_member.user

        if target_user == request.user:
            return Response({'error': 'You cannot perform moderation actions on yourself.'}, status=status.HTTP_400_BAD_REQUEST)
        if community.owner_id == target_user.id:
            return Response({'error': 'Cannot moderate the community owner.'}, status=status.HTTP_403_FORBIDDEN)

        caller_rank = 5 if request.user.role == 'admin' else ROLE_RANK.get(caller_role, 0)
        target_rank = ROLE_RANK.get(target_member.role, 1)
        if target_rank >= caller_rank and target_member.status == 'active':
            return Response({'error': 'Cannot modify a member with equal or higher role.'}, status=status.HTTP_403_FORBIDDEN)

        if action == 'approve':
            target_member.status = 'active'
            target_member.role = 'member'
            target_member.save(update_fields=['status', 'role', 'updated_at'])
            _sync_members_count(community)
            Notification.objects.create(
                recipient=target_user,
                sender=request.user,
                notification_type='community',
                title=f'Approved: {community.name}',
                message=f'Your request to join {community.name} was approved.',
                link_url=f'/communities/{community.slug or community.id}',
            )
            log_detail = f'Approved membership request for {target_user.username}'
        elif action == 'reject':
            target_member.delete()
            _sync_members_count(community)
            Notification.objects.create(
                recipient=target_user,
                sender=request.user,
                notification_type='community',
                title=f'Request Declined: {community.name}',
                message=f'Your request to join {community.name} was declined.',
                link_url='/communities',
            )
            log_detail = f'Rejected membership request for {target_user.username}'
        elif action == 'promote_moderator':
            if caller_role not in {'owner', 'admin'} and request.user.role != 'admin':
                return Response({'error': 'Only owner or admin can promote moderators.'}, status=status.HTTP_403_FORBIDDEN)
            target_member.role = 'moderator'
            target_member.status = 'active'
            target_member.save(update_fields=['role', 'status', 'updated_at'])
            log_detail = f'Promoted {target_user.username} to moderator'
        elif action == 'promote_admin':
            if caller_role != 'owner' and request.user.role != 'admin':
                return Response({'error': 'Only the owner can promote admins.'}, status=status.HTTP_403_FORBIDDEN)
            target_member.role = 'admin'
            target_member.status = 'active'
            target_member.save(update_fields=['role', 'status', 'updated_at'])
            log_detail = f'Promoted {target_user.username} to admin'
        elif action == 'demote_member':
            if caller_role not in {'owner', 'admin'} and request.user.role != 'admin':
                return Response({'error': 'Only owner or admin can demote moderators.'}, status=status.HTTP_403_FORBIDDEN)
            target_member.role = 'member'
            target_member.save(update_fields=['role', 'updated_at'])
            log_detail = f'Demoted {target_user.username} to member'
        elif action == 'remove':
            target_member.delete()
            _sync_members_count(community)
            log_detail = f'Removed {target_user.username} from community'
        elif action == 'ban':
            target_member.status = 'banned'
            target_member.role = 'member'
            target_member.save(update_fields=['status', 'role', 'updated_at'])
            _sync_members_count(community)
            log_detail = f'Banned {target_user.username} from community'
        elif action == 'unban':
            target_member.delete()
            _sync_members_count(community)
            log_detail = f'Unbanned {target_user.username}'
        else:
            return Response({'error': 'Invalid moderation action.'}, status=status.HTTP_400_BAD_REQUEST)

        CommunityModerationLog.objects.create(
            community=community,
            actor=request.user,
            action=action,
            target_user=target_user,
            details=log_detail,
        )
        return Response({'message': log_detail, 'members_count': community.members_count})


class TransferOwnershipView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, identifier):
        community = _resolve_community(identifier)
        if community.owner_id != request.user.id and request.user.role != 'admin':
            return Response({'error': 'Only the community owner can transfer ownership.'}, status=status.HTTP_403_FORBIDDEN)

        target_username = str(request.data.get('username') or '').strip()
        target_user = User.objects.filter(Q(username__iexact=target_username) | Q(email__iexact=target_username)).first()
        if not target_user:
            return Response({'error': 'Target student not found.'}, status=status.HTTP_404_NOT_FOUND)
        if target_user == community.owner:
            return Response({'error': 'User is already the owner.'}, status=status.HTTP_400_BAD_REQUEST)

        target_member = CommunityMember.objects.filter(community=community, user=target_user, status='active').first()
        if not target_member:
            return Response({'error': 'Target user must be an active community member.'}, status=status.HTTP_400_BAD_REQUEST)

        old_owner = community.owner
        community.owner = target_user
        community.save(update_fields=['owner', 'updated_at'])

        target_member.role = 'owner'
        target_member.save(update_fields=['role', 'updated_at'])

        if old_owner:
            CommunityMember.objects.filter(community=community, user=old_owner).update(role='admin')

        CommunityModerationLog.objects.create(
            community=community,
            actor=request.user,
            action='transfer_ownership',
            target_user=target_user,
            details=f'Transferred ownership to {target_user.username}',
        )
        Notification.objects.create(
            recipient=target_user,
            sender=request.user,
            notification_type='community',
            title=f'Ownership Transferred: {community.name}',
            message=f'You are now the owner of {community.name}.',
            link_url=f'/communities/{community.slug or community.id}',
        )
        return Response(CommunitySerializer(community, context={'request': request}).data)


class CommunityInviteView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, identifier):
        community = _resolve_community(identifier)
        caller_role = _get_active_role(community, request.user)
        if not caller_role:
            return Response({'error': 'Join this community first to invite others.'}, status=status.HTTP_403_FORBIDDEN)

        query = str(request.data.get('identifier') or request.data.get('username') or '').strip()
        if not query:
            return Response({'error': 'Username, roll number, or email is required.'}, status=status.HTTP_400_BAD_REQUEST)

        invitee = User.objects.filter(
            Q(username__iexact=query) | Q(email__iexact=query) | Q(roll_number__iexact=query)
        ).first()
        if not invitee:
            return Response({'error': 'Student account not found.'}, status=status.HTTP_404_NOT_FOUND)
        if invitee == request.user:
            return Response({'error': 'You cannot invite yourself.'}, status=status.HTTP_400_BAD_REQUEST)

        existing = CommunityMember.objects.filter(community=community, user=invitee).first()
        if existing and existing.status == 'active':
            return Response({'error': f'{invitee.username} is already a member.'}, status=status.HTTP_400_BAD_REQUEST)
        if existing and existing.status == 'banned':
            return Response({'error': 'Cannot invite a banned user.'}, status=status.HTTP_400_BAD_REQUEST)

        CommunityInvite.objects.update_or_create(
            community=community,
            invitee=invitee,
            defaults={'inviter': request.user, 'status': 'pending'},
        )
        sender_name = request.user.profile.display_name if hasattr(request.user, 'profile') and request.user.profile.display_name else request.user.username
        Notification.objects.create(
            recipient=invitee,
            sender=request.user,
            notification_type='community',
            title=f'Community Invite: {community.name}',
            message=f'{sender_name} invited you to join {community.name}.',
            link_url=f'/communities/{community.slug or community.id}',
        )
        return Response({'message': f'Invitation sent to {invitee.username}.'}, status=status.HTTP_201_CREATED)


class CommunityInviteRespondView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, identifier):
        community = _resolve_community(identifier)
        invite = get_object_or_404(CommunityInvite, community=community, invitee=request.user, status='pending')
        decision = str(request.data.get('decision') or 'accept').strip().lower()

        if decision == 'decline':
            invite.status = 'declined'
            invite.save(update_fields=['status', 'updated_at'])
            return Response({'status': 'declined', 'joined': False})

        invite.status = 'accepted'
        invite.save(update_fields=['status', 'updated_at'])
        CommunityMember.objects.update_or_create(
            community=community,
            user=request.user,
            defaults={'status': 'active', 'role': 'member'},
        )
        members_count = _sync_members_count(community)
        return Response({'status': 'accepted', 'joined': True, 'members_count': members_count})


class CommunityPostsView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, identifier):
        community = _resolve_community(identifier)
        caller_role = _get_active_role(community, request.user)
        if community.privacy == 'private' and not caller_role and request.user.role != 'admin':
            return Response({'error': 'This is a private community. Join to view discussions.'}, status=status.HTTP_403_FORBIDDEN)

        sort = (request.query_params.get('sort') or 'latest').strip().lower()
        raw_page = request.query_params.get('page', '1')
        raw_size = request.query_params.get('page_size', '10')
        page_num = int(raw_page) if str(raw_page).isdigit() and int(raw_page) > 0 else 1
        page_size = min(int(raw_size) if str(raw_size).isdigit() and int(raw_size) > 0 else 10, 30)

        qs = Post.objects.filter(community=community).select_related('author', 'author__profile', 'community')
        if sort == 'popular':
            qs = qs.order_by('-likes_count', '-comments_count', '-created_at')
        elif sort == 'pinned':
            qs = qs.filter(is_pinned=True).order_by('-created_at')
        else:
            qs = qs.order_by('-is_pinned', '-created_at')

        paginator = Paginator(qs, page_size)
        page_obj = paginator.get_page(page_num)
        posts_data = PostSerializer(page_obj.object_list, many=True, context={'request': request}).data

        pinned_qs = Post.objects.filter(community=community, is_pinned=True).select_related('author', 'author__profile', 'community').order_by('-created_at')[:5]
        pinned_data = PostSerializer(pinned_qs, many=True, context={'request': request}).data

        return Response({
            'posts': posts_data,
            'pinned_posts': pinned_data,
            'pagination': {
                'page': page_obj.number,
                'page_size': page_size,
                'total_pages': paginator.num_pages,
                'total_count': paginator.count,
                'has_next': page_obj.has_next(),
                'has_previous': page_obj.has_previous(),
            },
        })


class CommunityReportView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, identifier):
        community = _resolve_community(identifier)
        reason = str(request.data.get('reason') or 'other').strip()
        details = str(request.data.get('details') or '').strip()
        valid_reasons = {c[0] for c in ContentReport.REASON_CHOICES}
        if reason not in valid_reasons:
            reason = 'other'

        report, created = ContentReport.objects.get_or_create(
            reporter=request.user,
            content_type='community',
            target_id=community.id,
            status='pending',
            defaults={'reason': reason, 'details': details},
        )
        if not created:
            return Response({'message': 'You already have a pending report for this community.', 'report_id': report.id})

        return Response(
            {'message': 'Community report submitted to moderators.', 'report_id': report.id},
            status=status.HTTP_201_CREATED,
        )


class CommunityModerationView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, identifier):
        community = _resolve_community(identifier)
        caller_role = _get_active_role(community, request.user)
        if caller_role not in {'owner', 'admin', 'moderator'} and request.user.role != 'admin':
            return Response({'error': 'Moderator access required.'}, status=status.HTTP_403_FORBIDDEN)

        community_post_ids = list(Post.objects.filter(community=community).values_list('id', flat=True))
        reports_qs = ContentReport.objects.filter(
            Q(content_type='community', target_id=community.id) |
            Q(content_type='post', target_id__in=community_post_ids)
        ).select_related('reporter').order_by('-created_at')

        reports_data = [
            {
                'id': r.id,
                'content_type': r.content_type,
                'target_id': r.target_id,
                'reason': r.reason,
                'details': r.details,
                'status': r.status,
                'reporter_username': r.reporter.username,
                'created_at': r.created_at,
            }
            for r in reports_qs
        ]
        logs_data = CommunityModerationLogSerializer(community.moderation_logs.all()[:50], many=True).data
        pending_qs = CommunityMember.objects.filter(community=community, status='pending').select_related('user', 'user__profile')

        return Response({
            'pending_requests': CommunityMemberSerializer(pending_qs, many=True).data,
            'reports': reports_data,
            'logs': logs_data,
        })


class CommunityModerationReportActionView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, identifier, report_id):
        community = _resolve_community(identifier)
        caller_role = _get_active_role(community, request.user)
        if caller_role not in {'owner', 'admin', 'moderator'} and request.user.role != 'admin':
            return Response({'error': 'Moderator access required.'}, status=status.HTTP_403_FORBIDDEN)

        report = get_object_or_404(ContentReport, pk=report_id)
        action = str(request.data.get('action') or '').strip().lower()

        if action == 'resolve_delete' and report.content_type == 'post':
            post = Post.objects.filter(pk=report.target_id, community=community).first()
            if post:
                post.delete()
            report.status = 'resolved'
            report.save(update_fields=['status'])
            log_action = 'resolve_report'
            details = f'Deleted reported post #{report.target_id} and resolved report #{report.id}'
        elif action == 'dismiss':
            report.status = 'dismissed'
            report.save(update_fields=['status'])
            log_action = 'dismiss_report'
            details = f'Dismissed report #{report.id}'
        elif action == 'resolve':
            report.status = 'resolved'
            report.save(update_fields=['status'])
            log_action = 'resolve_report'
            details = f'Resolved report #{report.id}'
        else:
            return Response({'error': 'Invalid report action.'}, status=status.HTTP_400_BAD_REQUEST)

        CommunityModerationLog.objects.create(
            community=community,
            actor=request.user,
            action=log_action,
            target_post_id=report.target_id if report.content_type == 'post' else None,
            details=details,
        )
        return Response({'status': report.status, 'message': details})


class CommunityUploadView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def post(self, request):
        upload = request.FILES.get('file')
        kind = str(request.data.get('kind') or 'image').strip().lower()
        if not upload:
            return Response({'error': 'No file provided.'}, status=status.HTTP_400_BAD_REQUEST)

        ext = Path(upload.name).suffix.lower()
        if kind == 'document':
            if ext not in ALLOWED_DOC_EXTS:
                return Response({'error': 'Unsupported document format.'}, status=status.HTTP_400_BAD_REQUEST)
            if upload.size > 10 * 1024 * 1024:
                return Response({'error': 'Document must be 10MB or smaller.'}, status=status.HTTP_400_BAD_REQUEST)
            subdir = 'communities/documents'
        else:
            if ext not in ALLOWED_IMAGE_EXTS:
                return Response({'error': 'Unsupported image format. Use JPG, PNG, WebP, or GIF.'}, status=status.HTTP_400_BAD_REQUEST)
            if upload.size > 5 * 1024 * 1024:
                return Response({'error': 'Image must be 5MB or smaller.'}, status=status.HTTP_400_BAD_REQUEST)
            subdir = 'communities/images'

        safe_name = f"{uuid.uuid4().hex}{ext}"
        rel_path = os.path.join(subdir, safe_name).replace('\\', '/')
        saved_path = default_storage.save(rel_path, ContentFile(upload.read()))
        rel_url = f"{settings.MEDIA_URL.rstrip('/')}/{saved_path.lstrip('/')}"
        url = request.build_absolute_uri(rel_url)
        return Response(
            {
                'url': url,
                'name': upload.name[:120],
                'size': upload.size,
                'mime_type': getattr(upload, 'content_type', '') or '',
            },
            status=status.HTTP_201_CREATED,
        )
