from rest_framework import status, views, permissions
from rest_framework.response import Response
from django.shortcuts import get_object_or_404
from django.db.models import Q
from .models import AcademicResource, ResourceBookmark
from .serializers import AcademicResourceSerializer
from accounts.models import User

class ResourceListCreateView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        department = request.query_params.get('department')
        resource_type = request.query_params.get('type')
        subject = request.query_params.get('subject')
        search = request.query_params.get('search')
        year = request.query_params.get('year')
        bookmarked = request.query_params.get('bookmarked')

        queryset = AcademicResource.objects.all()

        if department and department != 'all':
            queryset = queryset.filter(department__icontains=department)
        if resource_type and resource_type != 'all':
            queryset = queryset.filter(resource_type=resource_type)
        if subject and subject != 'all':
            queryset = queryset.filter(subject__icontains=subject)
        if year and year != 'all':
            queryset = queryset.filter(year_semester__icontains=year)
        if search:
            queryset = queryset.filter(
                Q(title__icontains=search) |
                Q(subject__icontains=search) |
                Q(subject_code__icontains=search) |
                Q(description__icontains=search)
            )

        if bookmarked == 'true':
            user = request.user if request.user.is_authenticated else User.objects.first()
            if user:
                bookmarked_ids = ResourceBookmark.objects.filter(user=user).values_list('resource_id', flat=True)
                queryset = queryset.filter(id__in=bookmarked_ids)

        serializer = AcademicResourceSerializer(queryset, many=True, context={'request': request})
        return Response(serializer.data)

    def post(self, request):
        user = request.user if request.user.is_authenticated else User.objects.first()
        serializer = AcademicResourceSerializer(data=request.data, context={'request': request})
        if serializer.is_valid():
            resource = serializer.save(uploaded_by=user)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class ResourceDetailView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request, pk):
        resource = get_object_or_404(AcademicResource, pk=pk)
        return Response(AcademicResourceSerializer(resource, context={'request': request}).data)

class ToggleBookmarkResourceView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request, pk):
        resource = get_object_or_404(AcademicResource, pk=pk)
        user = request.user if request.user.is_authenticated else (
            User.objects.filter(email='jane.cooper@student.gbu.ac.in').first() or User.objects.first()
        )

        bm, created = ResourceBookmark.objects.get_or_create(resource=resource, user=user)
        if not created:
            bm.delete()
            if resource.bookmarks_count > 0:
                resource.bookmarks_count -= 1
                resource.save()
            return Response({'bookmarked': False, 'bookmarks_count': resource.bookmarks_count})
        else:
            resource.bookmarks_count += 1
            resource.save()
            return Response({'bookmarked': True, 'bookmarks_count': resource.bookmarks_count})

class DownloadResourceCounterView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request, pk):
        resource = get_object_or_404(AcademicResource, pk=pk)
        resource.downloads_count += 1
        resource.save()
        return Response({'downloads_count': resource.downloads_count, 'file_url': resource.file_url})
