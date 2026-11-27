from rest_framework import serializers
from .models import Notice


class NoticeSerializer(serializers.ModelSerializer):
    formatted_date = serializers.SerializerMethodField()

    class Meta:
        model = Notice
        fields = [
            'id',
            'title',
            'category',
            'summary',
            'content',
            'is_official',
            'issued_by',
            'target_departments',
            'importance',
            'pdf_attachment_url',
            'published_date',
            'published_date_text',
            'formatted_date',
            'source_url',
            'created_at',
        ]

    def get_formatted_date(self, obj):
        if obj.published_date:
            return f"{obj.published_date.day} {obj.published_date.strftime('%b %Y')}"
        if obj.published_date_text:
            return obj.published_date_text
        if obj.created_at:
            return f"{obj.created_at.day} {obj.created_at.strftime('%b %Y')}"
        return ''
