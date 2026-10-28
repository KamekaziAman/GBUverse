from rest_framework import serializers
from .models import Club, ClubProject, ClubAnnouncement

class ClubProjectSerializer(serializers.ModelSerializer):
    class Meta:
        model = ClubProject
        fields = '__all__'

class ClubAnnouncementSerializer(serializers.ModelSerializer):
    class Meta:
        model = ClubAnnouncement
        fields = '__all__'

class ClubSerializer(serializers.ModelSerializer):
    projects = ClubProjectSerializer(many=True, read_only=True)
    announcements = ClubAnnouncementSerializer(many=True, read_only=True)

    class Meta:
        model = Club
        fields = [
            'id', 'name', 'code', 'tagline', 'category', 'logo', 'banner', 'about',
            'faculty_coordinator', 'faculty_designation', 'student_head', 'student_deputy',
            'is_recruiting', 'recruitment_info', 'recruitment_deadline', 'members_count',
            'established_year', 'is_official', 'projects', 'announcements', 'created_at'
        ]
