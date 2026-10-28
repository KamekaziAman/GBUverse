from rest_framework import views, permissions
from rest_framework.response import Response
from django.shortcuts import get_object_or_404
from .models import Notice
from .serializers import NoticeSerializer

class NoticeListView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        category = request.query_params.get('category')
        limit = request.query_params.get('limit')
        queryset = Notice.objects.all()

        if category and category != 'all':
            queryset = queryset.filter(category=category)

        if limit and limit.isdigit():
            queryset = queryset[:int(limit)]

        serializer = NoticeSerializer(queryset, many=True)
        return Response(serializer.data)

class NoticeDetailView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request, pk):
        notice = get_object_or_404(Notice, pk=pk)
        return Response(NoticeSerializer(notice).data)
