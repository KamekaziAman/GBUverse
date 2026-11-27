from rest_framework import status, views, permissions
from rest_framework.response import Response
from rest_framework.exceptions import ValidationError
from django.shortcuts import get_object_or_404
from django.db import connection
from django.db.models import Q, Max
from django.db.models.functions import Coalesce
from .models import Post, PostLike, PostComment, SavedPost, PostRepost
from .serializers import PostSerializer, PostCommentSerializer
from accounts.models import User
from accounts.serializers import validate_safe_media_url
from communities.models import Community, CommunityMember, CommunityModerationLog
from notifications.models import Notification


def _get_community_mod_role(community, user):
    if not community or not user or not user.is_authenticated:
        return None
    if community.owner_id == user.id:
        return 'owner'
    member = CommunityMember.objects.filter(community=community, user=user, status='active').first()
    if member and member.role in {'owner', 'admin', 'moderator'}:
        return member.role
    return None


def _is_user_muted_in_community(community, user):
    if not community or not user:
        return False
    return CommunityMember.objects.filter(community=community, user=user, status='active', is_muted=True).exists()


class PostListCreateView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        queryset = Post.objects.all()

        tag = request.query_params.get('tag')
        if tag:
            normalized_tag = tag if tag.startswith('#') else f"#{tag}"
            if connection.vendor == 'postgresql':
                queryset = queryset.filter(tags__contains=[normalized_tag])
            else:
                matching_ids = [
                    p.id
                    for p in queryset.only('id', 'tags')
                    if isinstance(p.tags, list)
                    and any(isinstance(t, str) and t.lower() == normalized_tag.lower() for t in p.tags)
                ]
                queryset = queryset.filter(id__in=matching_ids)

        community_id = request.query_params.get('community')
        if community_id:
            queryset = queryset.filter(community_id=community_id)

        profile_user = None
        author_username = request.query_params.get('author')
        if author_username:
            profile_user = User.objects.filter(
                Q(username__iexact=author_username)
                | Q(roll_number__iexact=author_username)
                | Q(email__iexact=author_username)
            ).first()
            if profile_user:
                queryset = (
                    queryset.filter(Q(author=profile_user) | Q(reposts__user=profile_user))
                    .annotate(
                        activity_at=Coalesce(
                            Max('reposts__created_at', filter=Q(reposts__user=profile_user)),
                            'created_at',
                        )
                    )
                    .distinct()
                    .order_by('-activity_at', '-created_at')
                )
            else:
                queryset = queryset.filter(author__username=author_username)

        saved_only = request.query_params.get('saved')
        if saved_only == 'true':
            saved_post_ids = SavedPost.objects.filter(user=request.user).values_list('post_id', flat=True)
            queryset = queryset.filter(id__in=saved_post_ids)

        search = request.query_params.get('search')
        if search:
            queryset = queryset.filter(
                Q(content__icontains=search) |
                Q(author__username__icontains=search) |
                Q(tags__icontains=search)
            )

        serializer = PostSerializer(
            queryset,
            many=True,
            context={'request': request, 'profile_user': profile_user},
        )
        return Response(serializer.data)

    def post(self, request):
        author = request.user
        data = request.data

        content = (data.get('content') or '').strip()
        images = data.get('images', [])
        attachments = data.get('attachments', [])
        video_url = (data.get('video_url') or '').strip()
        poll_question = (data.get('poll_question') or '').strip()
        poll_options = data.get('poll_options', [])

        if not content and not images and not attachments and not poll_question:
            return Response(
                {'error': 'Post must contain text content, at least one image/document, or a poll.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not isinstance(images, list) or len(images) > 10:
            return Response({'error': 'Images must be a list of up to 10 items.'}, status=status.HTTP_400_BAD_REQUEST)

        if not isinstance(attachments, list) or len(attachments) > 5:
            return Response({'error': 'Attachments must be a list of up to 5 items.'}, status=status.HTTP_400_BAD_REQUEST)

        validated_images = []
        validated_attachments = []
        try:
            for img in images:
                if not isinstance(img, str):
                    return Response({'error': 'Each image must be a URL or base64 image string.'}, status=status.HTTP_400_BAD_REQUEST)
                validated_images.append(validate_safe_media_url(img, allow_data_image=True))
            for att in attachments:
                if not isinstance(att, dict) or not att.get('url'):
                    return Response({'error': 'Each attachment must include a valid url.'}, status=status.HTTP_400_BAD_REQUEST)
                safe_url = validate_safe_media_url(str(att.get('url')), allow_data_image=False)
                validated_attachments.append({
                    'name': str(att.get('name') or 'Document')[:120],
                    'url': safe_url,
                    'size': int(att.get('size') or 0),
                    'mime_type': str(att.get('mime_type') or '')[:80],
                })
            if video_url:
                video_url = validate_safe_media_url(video_url, allow_data_image=False)
        except ValidationError as exc:
            return Response({'error': exc.detail}, status=status.HTTP_400_BAD_REQUEST)

        community_obj = None
        community_id = data.get('community')
        if community_id:
            community_obj = Community.objects.filter(pk=community_id).first()
            if not community_obj:
                return Response({'error': 'Selected community does not exist.'}, status=status.HTTP_400_BAD_REQUEST)
            membership = CommunityMember.objects.filter(community=community_obj, user=author).first()
            if not membership or membership.status != 'active':
                return Response(
                    {'error': 'You must be an active member of this community to post.'},
                    status=status.HTTP_403_FORBIDDEN,
                )

        wants_pin = bool(data.get('is_pinned'))
        is_pinned = False
        if wants_pin and community_obj:
            if _get_community_mod_role(community_obj, author) or author.role in ['admin', 'moderator']:
                is_pinned = True

        if poll_question and (not isinstance(poll_options, list) or len(poll_options) < 2):
            return Response({'error': 'A poll requires at least 2 options.'}, status=status.HTTP_400_BAD_REQUEST)

        # Parse hashtags from content
        extracted_tags = [word for word in content.split() if word.startswith('#')]
        existing_tags = data.get('tags', [])
        if not isinstance(existing_tags, list):
            existing_tags = []
        combined_tags = list(set([t for t in existing_tags if isinstance(t, str)] + extracted_tags))

        post = Post.objects.create(
            author=author,
            content=content,
            images=validated_images,
            attachments=validated_attachments,
            video_url=video_url,
            tags=combined_tags,
            community=community_obj,
            poll_question=poll_question,
            poll_options=poll_options if poll_question else [],
            is_pinned=is_pinned,
        )

        if hasattr(author, 'profile'):
            author.profile.posts_count += 1
            author.profile.save(update_fields=['posts_count'])

        if community_obj:
            author_name = author.profile.display_name if hasattr(author, 'profile') and author.profile.display_name else author.username
            notif_title = (
                f"Moderator Announcement in {community_obj.name}"
                if is_pinned
                else f"New Post in {community_obj.name}"
            )
            notif_msg = f"{author_name}: {(content[:90] + '...') if len(content) > 90 else (content or 'Shared a new post')}"
            recipient_ids = list(
                CommunityMember.objects.filter(
                    community=community_obj,
                    status='active',
                    is_muted=False,
                ).exclude(user=author).values_list('user_id', flat=True)[:100]
            )
            if recipient_ids:
                Notification.objects.bulk_create([
                    Notification(
                        recipient_id=uid,
                        sender=author,
                        notification_type='community',
                        title=notif_title,
                        message=notif_msg,
                        link_url=f"/communities/{community_obj.slug or community_obj.id}",
                    )
                    for uid in recipient_ids
                ])

        serializer = PostSerializer(post, context={'request': request})
        return Response(serializer.data, status=status.HTTP_201_CREATED)


class PostDetailView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk):
        post = get_object_or_404(Post, pk=pk)
        return Response(PostSerializer(post, context={'request': request}).data)

    def patch(self, request, pk):
        post = get_object_or_404(Post, pk=pk)
        if post.author != request.user and request.user.role not in ['admin', 'moderator']:
            return Response({'error': 'Permission denied'}, status=status.HTTP_403_FORBIDDEN)

        data = request.data
        if 'content' in data:
            post.content = str(data.get('content') or '').strip()
        if 'tags' in data and isinstance(data['tags'], list):
            post.tags = [str(t).strip() for t in data['tags'] if isinstance(t, str) and str(t).strip()]
        if 'images' in data and isinstance(data['images'], list):
            try:
                post.images = [validate_safe_media_url(str(img), allow_data_image=True) for img in data['images'][:10]]
            except ValidationError as exc:
                return Response({'error': exc.detail}, status=status.HTTP_400_BAD_REQUEST)
        if 'attachments' in data and isinstance(data['attachments'], list):
            try:
                post.attachments = [
                    {
                        'name': str(att.get('name') or 'Document')[:120],
                        'url': validate_safe_media_url(str(att.get('url')), allow_data_image=False),
                        'size': int(att.get('size') or 0),
                        'mime_type': str(att.get('mime_type') or '')[:80],
                    }
                    for att in data['attachments'][:5]
                    if isinstance(att, dict) and att.get('url')
                ]
            except ValidationError as exc:
                return Response({'error': exc.detail}, status=status.HTTP_400_BAD_REQUEST)

        if not post.content and not post.images and not post.attachments and not post.poll_question:
            return Response({'error': 'Post cannot be empty.'}, status=status.HTTP_400_BAD_REQUEST)

        post.save()
        return Response(PostSerializer(post, context={'request': request}).data)

    def delete(self, request, pk):
        post = get_object_or_404(Post, pk=pk)
        mod_role = _get_community_mod_role(post.community, request.user)
        if post.author == request.user or request.user.role in ['admin', 'moderator'] or mod_role:
            author_profile = getattr(post.author, 'profile', None)
            community_obj = post.community
            post_id = post.id
            post.delete()
            if author_profile and author_profile.posts_count > 0:
                author_profile.posts_count -= 1
                author_profile.save(update_fields=['posts_count'])
            if community_obj and mod_role and post.author != request.user:
                CommunityModerationLog.objects.create(
                    community=community_obj,
                    actor=request.user,
                    action='delete_post',
                    target_user=post.author,
                    target_post_id=post_id,
                    details=f'Deleted post #{post_id}',
                )
            return Response({'message': 'Post deleted successfully'}, status=status.HTTP_204_NO_CONTENT)
        return Response({'error': 'Permission denied'}, status=status.HTTP_403_FORBIDDEN)


class TogglePinPostView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        post = get_object_or_404(Post, pk=pk)
        mod_role = _get_community_mod_role(post.community, request.user)
        if not mod_role and request.user.role not in ['admin', 'moderator']:
            return Response({'error': 'Only community moderators or admins can pin posts.'}, status=status.HTTP_403_FORBIDDEN)

        post.is_pinned = not post.is_pinned
        post.save(update_fields=['is_pinned'])
        if post.community:
            CommunityModerationLog.objects.create(
                community=post.community,
                actor=request.user,
                action='pin_post' if post.is_pinned else 'unpin_post',
                target_user=post.author,
                target_post_id=post.id,
                details=f"{'Pinned' if post.is_pinned else 'Unpinned'} post #{post.id}",
            )
        return Response({'is_pinned': post.is_pinned, 'post_id': post.id})


class ToggleLikeView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        post = get_object_or_404(Post, pk=pk)
        like, created = PostLike.objects.get_or_create(post=post, user=request.user)
        if not created:
            like.delete()
            if post.likes_count > 0:
                post.likes_count -= 1
                post.save(update_fields=['likes_count'])
            return Response({'liked': False, 'likes_count': post.likes_count})
        else:
            post.likes_count += 1
            post.save(update_fields=['likes_count'])
            return Response({'liked': True, 'likes_count': post.likes_count})


class ToggleSaveView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        post = get_object_or_404(Post, pk=pk)
        save_obj, created = SavedPost.objects.get_or_create(post=post, user=request.user)
        if not created:
            save_obj.delete()
            if post.saves_count > 0:
                post.saves_count -= 1
                post.save(update_fields=['saves_count'])
            return Response({'saved': False, 'saves_count': post.saves_count})
        else:
            post.saves_count += 1
            post.save(update_fields=['saves_count'])
            return Response({'saved': True, 'saves_count': post.saves_count})


class ToggleRepostView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        post = get_object_or_404(Post, pk=pk)
        repost, created = PostRepost.objects.get_or_create(post=post, user=request.user)
        if not created:
            repost.delete()
            if post.shares_count > 0:
                post.shares_count -= 1
                post.save(update_fields=['shares_count'])
            return Response({'reposted': False, 'shares_count': post.shares_count})

        post.shares_count += 1
        post.save(update_fields=['shares_count'])

        if post.author != request.user and not _is_user_muted_in_community(post.community, post.author):
            sender_name = (
                request.user.profile.display_name
                if hasattr(request.user, 'profile') and request.user.profile.display_name
                else request.user.username
            )
            Notification.objects.create(
                recipient=post.author,
                sender=request.user,
                notification_type='like',
                title='Post Reposted',
                message=f"{sender_name} reposted your post.",
                link_url=f"/profile/{request.user.username}",
            )

        return Response({'reposted': True, 'shares_count': post.shares_count})


class PostCommentListCreateView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk):
        post = get_object_or_404(Post, pk=pk)
        comments = post.comments.filter(parent__isnull=True).select_related('user', 'user__profile')
        return Response(PostCommentSerializer(comments, many=True).data)

    def post(self, request, pk):
        post = get_object_or_404(Post, pk=pk)
        content = request.data.get('content', '').strip()
        if not content:
            return Response({'error': 'Comment content cannot be empty'}, status=status.HTTP_400_BAD_REQUEST)

        parent_id = request.data.get('parent')
        parent_comment = None
        if parent_id:
            parent_comment = PostComment.objects.filter(pk=parent_id, post=post).first()
            if not parent_comment:
                return Response({'error': 'Parent comment not found.'}, status=status.HTTP_400_BAD_REQUEST)

        comment = PostComment.objects.create(post=post, user=request.user, parent=parent_comment, content=content)
        post.comments_count += 1
        post.save(update_fields=['comments_count'])

        sender_name = request.user.profile.display_name if hasattr(request.user, 'profile') and request.user.profile.display_name else request.user.username
        link_url = f"/communities/{post.community.slug or post.community.id}" if post.community else "/"

        if parent_comment and parent_comment.user != request.user and not _is_user_muted_in_community(post.community, parent_comment.user):
            Notification.objects.create(
                recipient=parent_comment.user,
                sender=request.user,
                notification_type='comment',
                title='New Reply to Your Comment',
                message=f"{sender_name} replied: {(content[:80] + '...') if len(content) > 80 else content}",
                link_url=link_url,
            )
        elif post.author != request.user and not _is_user_muted_in_community(post.community, post.author):
            Notification.objects.create(
                recipient=post.author,
                sender=request.user,
                notification_type='comment',
                title='New Comment on Your Post',
                message=f"{sender_name} commented: {(content[:80] + '...') if len(content) > 80 else content}",
                link_url=link_url,
            )

        return Response(PostCommentSerializer(comment).data, status=status.HTTP_201_CREATED)


class VotePollView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        post = get_object_or_404(Post, pk=pk)
        option_id = request.data.get('option_id')
        if option_id is None:
            return Response({'error': 'option_id is required.'}, status=status.HTTP_400_BAD_REQUEST)

        user_identifier = request.user.username
        options = post.poll_options or []
        option_found = False
        for opt in options:
            voters = opt.get('voters', [])
            if str(opt.get('id')) == str(option_id):
                option_found = True
                if user_identifier not in voters:
                    voters.append(user_identifier)
                    opt['votes'] = opt.get('votes', 0) + 1
                    opt['voters'] = voters
            else:
                if user_identifier in voters:
                    voters.remove(user_identifier)
                    opt['votes'] = max(0, opt.get('votes', 1) - 1)
                    opt['voters'] = voters

        if not option_found:
            return Response({'error': 'Invalid poll option.'}, status=status.HTTP_400_BAD_REQUEST)

        post.poll_options = options
        post.save(update_fields=['poll_options'])
        return Response({'poll_options': post.poll_options})
