from django.db.models import Q
from rest_framework import serializers
from .models import Profile, Follow
from posts.models import Post
from accounts.serializers import validate_safe_media_url


class ProfileSummarySerializer(serializers.ModelSerializer):
    username = serializers.CharField(source='user.username', read_only=True)
    email = serializers.EmailField(source='user.email', read_only=True)
    role = serializers.CharField(source='user.role', read_only=True)
    roll_number = serializers.CharField(source='user.roll_number', read_only=True)
    posts_count = serializers.SerializerMethodField()
    followers_count = serializers.SerializerMethodField()
    following_count = serializers.SerializerMethodField()

    class Meta:
        model = Profile
        fields = [
            'id', 'username', 'email', 'role', 'roll_number', 'display_name',
            'department', 'school', 'course', 'branch', 'specialization', 'academic_year', 'batch',
            'avatar', 'cover_image', 'bio', 'wallet_or_uid', 'is_verified',
            'is_onboarded', 'posts_count', 'followers_count', 'following_count'
        ]

    def get_posts_count(self, obj):
        return Post.objects.filter(Q(author=obj.user) | Q(reposts__user=obj.user)).distinct().count()

    def get_followers_count(self, obj):
        return Follow.objects.filter(following=obj.user).count()

    def get_following_count(self, obj):
        return Follow.objects.filter(follower=obj.user).count()


class ProfileDetailSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source='user.username', read_only=True)
    email = serializers.EmailField(source='user.email', read_only=True)
    role = serializers.CharField(source='user.role', read_only=True)
    roll_number = serializers.CharField(source='user.roll_number', read_only=True)
    posts_count = serializers.SerializerMethodField()
    followers_count = serializers.SerializerMethodField()
    following_count = serializers.SerializerMethodField()
    mutual_followers_count = serializers.SerializerMethodField()
    is_following = serializers.SerializerMethodField()
    follows_me = serializers.SerializerMethodField()

    class Meta:
        model = Profile
        fields = [
            'id', 'username', 'email', 'role', 'roll_number', 'display_name',
            'department', 'school', 'course', 'branch', 'specialization', 'academic_year', 'batch',
            'avatar', 'cover_image', 'bio', 'wallet_or_uid', 'skills', 'interests',
            'badges', 'posts_count', 'followers_count', 'following_count',
            'mutual_followers_count', 'is_verified', 'is_onboarded', 'is_following', 'follows_me',
            'saved_timetable_school', 'saved_timetable_dept', 'saved_timetable_programme',
            'saved_timetable_section_id', 'saved_timetable_section_label', 'timetable_reminders_enabled',
            'created_at'
        ]
        read_only_fields = [
            'id', 'username', 'email', 'role', 'roll_number', 'wallet_or_uid',
            'badges', 'posts_count', 'followers_count', 'following_count',
            'mutual_followers_count', 'is_verified', 'is_onboarded', 'is_following', 'follows_me', 'created_at'
        ]

    def get_posts_count(self, obj):
        return Post.objects.filter(Q(author=obj.user) | Q(reposts__user=obj.user)).distinct().count()

    def get_followers_count(self, obj):
        return Follow.objects.filter(following=obj.user).count()

    def get_following_count(self, obj):
        return Follow.objects.filter(follower=obj.user).count()

    def get_mutual_followers_count(self, obj):
        request = self.context.get('request')
        if not request or not request.user.is_authenticated or request.user == obj.user:
            return 0
        my_following_ids = set(
            Follow.objects.filter(follower=request.user).values_list('following_id', flat=True)
        )
        if not my_following_ids:
            return 0
        their_follower_ids = set(
            Follow.objects.filter(following=obj.user).values_list('follower_id', flat=True)
        )
        return len(my_following_ids & their_follower_ids)

    def get_is_following(self, obj):
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            return Follow.objects.filter(follower=request.user, following=obj.user).exists()
        return False

    def get_follows_me(self, obj):
        request = self.context.get('request')
        if request and request.user.is_authenticated and request.user != obj.user:
            return Follow.objects.filter(follower=obj.user, following=request.user).exists()
        return False


class ProfileUpdateSerializer(serializers.ModelSerializer):
    """Restricts self-service profile updates to safe user-editable fields."""

    class Meta:
        model = Profile
        fields = [
            'display_name', 'bio', 'avatar', 'cover_image',
            'skills', 'interests', 'department', 'school',
            'course', 'branch', 'specialization', 'batch',
            'saved_timetable_school', 'saved_timetable_dept', 'saved_timetable_programme',
            'saved_timetable_section_id', 'saved_timetable_section_label', 'timetable_reminders_enabled',
        ]

    def validate_avatar(self, value):
        return validate_safe_media_url(value, allow_data_image=True)

    def validate_cover_image(self, value):
        return validate_safe_media_url(value, allow_data_image=True)
