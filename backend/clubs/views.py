from rest_framework import status, views, permissions
from rest_framework.response import Response
from django.shortcuts import get_object_or_404
from .models import Club, ClubProject, ClubAnnouncement
from .serializers import ClubSerializer, ClubAnnouncementSerializer

class ClubListView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        category = request.query_params.get('category')
        recruiting_only = request.query_params.get('recruiting')
        queryset = Club.objects.all()

        if category and category != 'all':
            queryset = queryset.filter(category=category)
        if recruiting_only == 'true':
            queryset = queryset.filter(is_recruiting=True)

        serializer = ClubSerializer(queryset, many=True)
        return Response(serializer.data)

class ClubDetailView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request, pk_or_code):
        if pk_or_code.isdigit():
            club = get_object_or_404(Club, pk=int(pk_or_code))
        else:
            club = get_object_or_404(Club, code__iexact=pk_or_code)
        return Response(ClubSerializer(club).data)
