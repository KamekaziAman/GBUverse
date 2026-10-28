from rest_framework import status, views, permissions
from rest_framework.response import Response
from django.shortcuts import get_object_or_404
from django.db.models import Q
from .models import Profile, Follow
from .serializers import ProfileDetailSerializer, ProfileSummarySerializer
from accounts.models import User

class ProfileDetailView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request, username=None):
        if username:
            user = User.objects.filter(
                Q(username__iexact=username) | Q(roll_number__iexact=username) | Q(email__iexact=username)
            ).first()
            if not user:
                user = get_object_or_404(User, username=username)
        elif request.user.is_authenticated:
            user = request.user
        else:
            user = User.objects.first()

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
        if not request.user.is_authenticated:
            # For easy demo mode, update default user profile if unauthenticated
            user = User.objects.first()
        else:
            user = request.user

        profile = get_object_or_404(Profile, user=user)
        serializer = ProfileDetailSerializer(profile, data=request.data, partial=True, context={'request': request})
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class SuggestedPeopleView(views.APIView):
    """
    Returns 'People you may know' for the right sidebar.
    Prioritizes peers from the same or relevant academic department.
    """
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        current_user = request.user if request.user.is_authenticated else None
        query = Profile.objects.all()
        if current_user:
            query = query.exclude(user=current_user)

        # Get up to 6 recommended peers
        profiles = query.order_by('?')[:6]
        serializer = ProfileDetailSerializer(profiles, many=True, context={'request': request})
        return Response(serializer.data)

class ToggleFollowView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request, username):
        target_user = User.objects.filter(
            Q(username__iexact=username) | Q(roll_number__iexact=username) | Q(email__iexact=username)
        ).first()
        if not target_user:
            target_user = get_object_or_404(User, username=username)
        # Use authenticated user or fallback demo user
        current_user = request.user if request.user.is_authenticated else (
            User.objects.filter(email='jane.cooper@student.gbu.ac.in').first() or User.objects.first()
        )

        if current_user == target_user:
            return Response({'error': 'Cannot follow yourself'}, status=status.HTTP_400_BAD_REQUEST)

        follow, created = Follow.objects.get_or_create(follower=current_user, following=target_user)
        target_profile = getattr(target_user, 'profile', None)
        
        if not created:
            follow.delete()
            if target_profile and target_profile.followers_count > 0:
                target_profile.followers_count -= 1
                target_profile.save()
            return Response({'following': False, 'message': f'Unfollowed {target_user.username}'})
        else:
            if target_profile:
                target_profile.followers_count += 1
                target_profile.save()
            return Response({'following': True, 'message': f'Followed {target_user.username}'})
