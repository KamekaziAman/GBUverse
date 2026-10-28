from rest_framework import serializers
from .models import Profile, Follow

class ProfileSummarySerializer(serializers.ModelSerializer):
    username = serializers.CharField(source='user.username', read_only=True)
    email = serializers.EmailField(source='user.email', read_only=True)
    role = serializers.CharField(source='user.role', read_only=True)
    roll_number = serializers.CharField(source='user.roll_number', read_only=True)

    class Meta:
        model = Profile
        fields = [
            'id', 'username', 'email', 'role', 'roll_number', 'display_name',
            'department', 'school', 'course', 'branch', 'specialization', 'academic_year', 'batch',
            'avatar', 'cover_image', 'bio', 'wallet_or_uid', 'is_verified',
            'is_onboarded', 'posts_count', 'followers_count', 'following_count'
        ]

class ProfileDetailSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source='user.username', read_only=True)
    email = serializers.EmailField(source='user.email', read_only=True)
    role = serializers.CharField(source='user.role', read_only=True)
    roll_number = serializers.CharField(source='user.roll_number', read_only=True)
    is_following = serializers.SerializerMethodField()

    class Meta:
        model = Profile
        fields = [
            'id', 'username', 'email', 'role', 'roll_number', 'display_name',
            'department', 'school', 'course', 'branch', 'specialization', 'academic_year', 'batch',
            'avatar', 'cover_image', 'bio', 'wallet_or_uid', 'skills', 'interests',
            'badges', 'posts_count', 'followers_count', 'following_count',
            'is_verified', 'is_onboarded', 'is_following', 'created_at'
        ]

    def get_is_following(self, obj):
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            return Follow.objects.filter(follower=request.user, following=obj.user).exists()
        return False
