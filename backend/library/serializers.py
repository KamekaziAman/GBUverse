from rest_framework import serializers
from .models import AcademicResource, ResourceBookmark
from accounts.serializers import validate_safe_media_url


class AcademicResourceSerializer(serializers.ModelSerializer):
    uploader_name = serializers.CharField(source='uploaded_by.username', read_only=True)
    is_bookmarked = serializers.SerializerMethodField()

    class Meta:
        model = AcademicResource
        fields = [
            'id', 'title', 'resource_type', 'department', 'course',
            'year_semester', 'subject', 'subject_code', 'description',
            'file_url', 'file_size', 'file_format', 'uploaded_by',
            'uploader_name', 'downloads_count', 'upvotes_count',
            'bookmarks_count', 'is_verified', 'is_bookmarked', 'created_at'
        ]
        read_only_fields = ['downloads_count', 'upvotes_count', 'bookmarks_count', 'uploaded_by', 'is_verified']

    def validate_file_url(self, value):
        return validate_safe_media_url(value, allow_data_image=False)

    def get_is_bookmarked(self, obj):
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            return ResourceBookmark.objects.filter(resource=obj, user=request.user).exists()
        return False
