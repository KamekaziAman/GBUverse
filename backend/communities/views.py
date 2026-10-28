from rest_framework import status, views, permissions
from rest_framework.response import Response
from django.shortcuts import get_object_or_404
from .models import Community, CommunityMember
from .serializers import CommunitySerializer
from accounts.models import User

class CommunityListCreateView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        category = request.query_params.get('category')
        search = request.query_params.get('search')
        queryset = Community.objects.all()

        if category == 'joined':
            user = request.user if request.user.is_authenticated else (
                User.objects.filter(email='jane.cooper@student.gbu.ac.in').first() or User.objects.first()
            )
            queryset = queryset.filter(memberships__user=user)
        elif category and category != 'all':
            queryset = queryset.filter(category=category)
        if search:
            queryset = queryset.filter(name__icontains=search) | queryset.filter(description__icontains=search)

        serializer = CommunitySerializer(queryset, many=True, context={'request': request})
        return Response(serializer.data)

    def post(self, request):
        user = request.user if request.user.is_authenticated else User.objects.first()
        serializer = CommunitySerializer(data=request.data, context={'request': request})
        if serializer.is_valid():
            community = serializer.save(creator=user)
            CommunityMember.objects.create(community=community, user=user, role='admin')
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class SuggestedCommunitiesView(views.APIView):
    """
    Returns suggested communities for the right sidebar matching screenshot:
    CSE Discussion, Placements & Internships, Gaming @ GBU, Sports & Fitness, Lost & Found.
    """
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        communities = Community.objects.all()[:5]
        serializer = CommunitySerializer(communities, many=True, context={'request': request})
        return Response(serializer.data)

class ToggleJoinCommunityView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request, pk):
        community = get_object_or_404(Community, pk=pk)
        user = request.user if request.user.is_authenticated else (
            User.objects.filter(email='jane.cooper@student.gbu.ac.in').first() or User.objects.first()
        )

        member, created = CommunityMember.objects.get_or_create(community=community, user=user)
        if not created:
            member.delete()
            if community.members_count > 0:
                community.members_count -= 1
                community.save()
            return Response({'joined': False, 'members_count': community.members_count})
        else:
            community.members_count += 1
            community.save()
            return Response({'joined': True, 'members_count': community.members_count})
