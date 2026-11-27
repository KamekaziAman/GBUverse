from rest_framework import views, permissions
from rest_framework.response import Response
from django.shortcuts import get_object_or_404
from django.db.models import Q
from .models import CampusLocation
from .serializers import CampusLocationSerializer

class CampusLocationListView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        category = request.query_params.get('category')
        search = request.query_params.get('search')
        queryset = CampusLocation.objects.all()

        if category and category != 'all':
            queryset = queryset.filter(category=category)
        if search:
            queryset = queryset.filter(
                Q(name__icontains=search) |
                Q(description__icontains=search) |
                Q(popular_for__icontains=search)
            )

        serializer = CampusLocationSerializer(queryset, many=True)
        return Response(serializer.data)

class CampusLocationDetailView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk):
        location = get_object_or_404(CampusLocation, pk=pk)
        return Response(CampusLocationSerializer(location).data)
