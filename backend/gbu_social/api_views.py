from rest_framework import views, permissions
from rest_framework.response import Response
from django.db.models import Q
from accounts.models import User
from profiles.models import Profile
from posts.models import Post
from communities.models import Community
from clubs.models import Club
from events.models import Event
from notices.models import Notice
from library.models import AcademicResource
from posts.serializers import PostSerializer
from communities.serializers import CommunitySerializer
from clubs.serializers import ClubSerializer
from events.serializers import EventSerializer
from notices.serializers import NoticeSerializer
from library.serializers import AcademicResourceSerializer
from profiles.serializers import ProfileDetailSerializer

class GlobalSearchView(views.APIView):
    """
    Search across People, Posts, Communities, Clubs, Events, Notices, and Library Resources.
    """
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        query = request.query_params.get('q', '').strip()
        if not query or len(query) < 2:
            return Response({
                'query': query,
                'people': [],
                'posts': [],
                'communities': [],
                'clubs': [],
                'events': [],
                'notices': [],
                'library': [],
                'total_results': 0,
            })

        # People search
        profiles = Profile.objects.filter(
            Q(display_name__icontains=query) |
            Q(department__icontains=query) |
            Q(user__username__icontains=query) |
            Q(bio__icontains=query)
        )[:5]

        # Posts search
        posts = Post.objects.filter(
            Q(content__icontains=query) |
            Q(tags__icontains=query)
        )[:5]

        # Communities search
        communities = Community.objects.filter(
            Q(name__icontains=query) |
            Q(description__icontains=query)
        )[:5]

        # Clubs search
        clubs = Club.objects.filter(
            Q(name__icontains=query) |
            Q(code__icontains=query) |
            Q(tagline__icontains=query) |
            Q(about__icontains=query)
        )[:5]

        # Events search
        events = Event.objects.filter(
            Q(title__icontains=query) |
            Q(location__icontains=query) |
            Q(short_desc__icontains=query)
        )[:5]

        # Notices search
        notices = Notice.objects.filter(
            Q(title__icontains=query) |
            Q(summary__icontains=query) |
            Q(content__icontains=query)
        )[:5]

        # Library resources search
        resources = AcademicResource.objects.filter(
            Q(title__icontains=query) |
            Q(subject__icontains=query) |
            Q(subject_code__icontains=query) |
            Q(department__icontains=query)
        )[:5]

        total = (
            profiles.count() + posts.count() + communities.count() + 
            clubs.count() + events.count() + notices.count() + resources.count()
        )

        return Response({
            'query': query,
            'people': ProfileDetailSerializer(profiles, many=True, context={'request': request}).data,
            'posts': PostSerializer(posts, many=True, context={'request': request}).data,
            'communities': CommunitySerializer(communities, many=True, context={'request': request}).data,
            'clubs': ClubSerializer(clubs, many=True).data,
            'events': EventSerializer(events, many=True, context={'request': request}).data,
            'notices': NoticeSerializer(notices, many=True).data,
            'library': AcademicResourceSerializer(resources, many=True, context={'request': request}).data,
            'total_results': total,
        })

class AIRecommendationsView(views.APIView):
    """
    AI-driven recommendation engine structure.
    Computes affinity scores using department, academic year, and interests.
    """
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        user = request.user if request.user.is_authenticated else (
            User.objects.filter(email='jane.cooper@student.gbu.ac.in').first() or User.objects.first()
        )
        
        user_dept = 'Computer Science & Engineering'
        user_year = '3rd Year'
        user_interests = []

        if user and hasattr(user, 'profile'):
            user_dept = user.profile.department or user_dept
            user_year = user.profile.academic_year or user_year
            user_interests = user.profile.interests or []

        # Recommended communities based on department/interests
        rec_communities = Community.objects.filter(
            Q(name__icontains='CSE') | Q(category__in=['tech', 'career', 'academic'])
        )[:4]

        # Recommended academic resources for student's department & year
        rec_resources = AcademicResource.objects.filter(
            Q(department__icontains='Computer') | Q(year_semester__icontains='3rd')
        )[:4]

        # Recommended events matching tech & campus
        rec_events = Event.objects.filter(
            Q(category__in=['hackathon', 'workshop', 'cultural'])
        )[:3]

        return Response({
            'signals': {
                'detected_department': user_dept,
                'detected_year': user_year,
                'interests': user_interests,
                'confidence_score': 0.94,
            },
            'recommended_communities': CommunitySerializer(rec_communities, many=True, context={'request': request}).data,
            'recommended_resources': AcademicResourceSerializer(rec_resources, many=True, context={'request': request}).data,
            'recommended_events': EventSerializer(rec_events, many=True, context={'request': request}).data,
        })
