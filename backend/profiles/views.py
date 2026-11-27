from rest_framework import status, views, permissions
from rest_framework.response import Response
from django.shortcuts import get_object_or_404
from django.db.models import Q
from .models import Profile, Follow
from .serializers import ProfileDetailSerializer, ProfileUpdateSerializer
from accounts.models import User
from notifications.models import Notification


def _resolve_user_by_identifier(request, username=None):
    if not username or username.lower() == 'me':
        return request.user
    user = User.objects.filter(
        Q(username__iexact=username) | Q(roll_number__iexact=username) | Q(email__iexact=username)
    ).first()
    if not user:
        user = get_object_or_404(User, username=username)
    return user


class ProfileDetailView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, username=None):
        user = _resolve_user_by_identifier(request, username)

        profile, _ = Profile.objects.get_or_create(
            user=user,
            defaults={
                'display_name': user.username,
                'department': 'Computer Science & Engineering',
                'academic_year': '3rd Year',
            }
        )
        serializer = ProfileDetailSerializer(profile, context={'request': request})
        return Response(serializer.data)

    def patch(self, request, username=None):
        if username and username.lower() not in {
            request.user.username.lower(),
            (request.user.roll_number or '').lower(),
            request.user.email.lower(),
        }:
            return Response({'error': 'You can only update your own profile.'}, status=status.HTTP_403_FORBIDDEN)

        profile = get_object_or_404(Profile, user=request.user)
        serializer = ProfileUpdateSerializer(profile, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response(ProfileDetailSerializer(profile, context={'request': request}).data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class SuggestedPeopleView(views.APIView):
    """
    Returns 'People you may know' (excluding self, superusers, and already-followed users).
    """
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        show_all = str(request.query_params.get('all', '')).lower() in {'1', 'true', 'yes'}
        limit = 50 if show_all else 6
        already_following_ids = Follow.objects.filter(follower=request.user).values_list('following_id', flat=True)
        profiles = (
            Profile.objects
            .select_related('user')
            .exclude(user=request.user)
            .exclude(user__is_superuser=True)
            .exclude(user_id__in=already_following_ids)
            .order_by('-created_at')[:limit]
        )
        serializer = ProfileDetailSerializer(profiles, many=True, context={'request': request})
        return Response(serializer.data)


class ToggleFollowView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, username):
        target_user = User.objects.filter(
            Q(username__iexact=username) | Q(roll_number__iexact=username) | Q(email__iexact=username)
        ).first()
        if not target_user:
            target_user = get_object_or_404(User, username=username)

        current_user = request.user
        if current_user == target_user:
            return Response({'error': 'Cannot follow yourself'}, status=status.HTTP_400_BAD_REQUEST)

        follow, created = Follow.objects.get_or_create(follower=current_user, following=target_user)
        target_profile = getattr(target_user, 'profile', None)
        current_profile = getattr(current_user, 'profile', None)

        if not created:
            follow.delete()
            Notification.objects.filter(
                recipient=target_user,
                sender=current_user,
                notification_type='follow',
                is_read=False,
            ).delete()
            if target_profile and target_profile.followers_count > 0:
                target_profile.followers_count -= 1
                target_profile.save(update_fields=['followers_count'])
            if current_profile and current_profile.following_count > 0:
                current_profile.following_count -= 1
                current_profile.save(update_fields=['following_count'])
            return Response({
                'following': False,
                'followers_count': target_profile.followers_count if target_profile else 0,
                'following_count': current_profile.following_count if current_profile else 0,
                'message': f'Unfollowed {target_user.username}',
            })
        else:
            if target_profile:
                target_profile.followers_count += 1
                target_profile.save(update_fields=['followers_count'])
            if current_profile:
                current_profile.following_count += 1
                current_profile.save(update_fields=['following_count'])
            sender_name = (
                current_profile.display_name
                if current_profile and current_profile.display_name
                else current_user.username
            )
            Notification.objects.create(
                recipient=target_user,
                sender=current_user,
                notification_type='follow',
                title='New Follower',
                message=f'{sender_name} started following you.',
                link_url=f'/profile/{current_user.username}',
            )
            return Response({
                'following': True,
                'followers_count': target_profile.followers_count if target_profile else 0,
                'following_count': current_profile.following_count if current_profile else 0,
                'message': f'Followed {target_user.username}',
            })


class ProfileConnectionsView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]
    connection_type = 'followers'

    def get(self, request, username):
        target_user = _resolve_user_by_identifier(request, username)
        if self.connection_type == 'following':
            user_ids = Follow.objects.filter(follower=target_user).values_list('following_id', flat=True)
        else:
            user_ids = Follow.objects.filter(following=target_user).values_list('follower_id', flat=True)

        profiles = Profile.objects.filter(user_id__in=user_ids).select_related('user').order_by('display_name')
        serializer = ProfileDetailSerializer(profiles, many=True, context={'request': request})
        return Response(serializer.data)
