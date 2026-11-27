from rest_framework import serializers
from .models import Post, PostLike, PostComment, SavedPost, PostRepost


class PostCommentSerializer(serializers.ModelSerializer):
    author_username = serializers.CharField(source='user.username', read_only=True)
    author_name = serializers.SerializerMethodField()
    author_avatar = serializers.SerializerMethodField()
    replies = serializers.SerializerMethodField()

    class Meta:
        model = PostComment
        fields = [
            'id',
            'user',
            'parent',
            'author_username',
            'author_name',
            'author_avatar',
            'content',
            'likes_count',
            'replies',
            'created_at',
        ]
        read_only_fields = ['user', 'created_at', 'likes_count', 'replies']

    def get_author_name(self, obj):
        if hasattr(obj.user, 'profile') and obj.user.profile.display_name:
            return obj.user.profile.display_name
        return obj.user.username

    def get_author_avatar(self, obj):
        if hasattr(obj.user, 'profile') and obj.user.profile.avatar:
            return obj.user.profile.avatar
        return f"https://api.dicebear.com/7.x/avataaars/svg?seed={obj.user.username}"

    def get_replies(self, obj):
        if obj.parent_id is not None:
            return []
        qs = obj.replies.select_related('user', 'user__profile').order_by('created_at')
        return PostCommentSerializer(qs, many=True).data


class PostSerializer(serializers.ModelSerializer):
    author = serializers.SerializerMethodField()
    is_liked = serializers.SerializerMethodField()
    is_saved = serializers.SerializerMethodField()
    is_reposted = serializers.SerializerMethodField()
    reposted_by = serializers.SerializerMethodField()
    top_comments = serializers.SerializerMethodField()
    community_name = serializers.CharField(source='community.name', read_only=True)
    community_slug = serializers.CharField(source='community.slug', read_only=True)

    class Meta:
        model = Post
        fields = [
            'id',
            'author',
            'content',
            'images',
            'attachments',
            'video_url',
            'tags',
            'mentions',
            'community',
            'community_name',
            'community_slug',
            'poll_question',
            'poll_options',
            'likes_count',
            'comments_count',
            'shares_count',
            'saves_count',
            'is_liked',
            'is_saved',
            'is_reposted',
            'reposted_by',
            'top_comments',
            'is_pinned',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['likes_count', 'comments_count', 'shares_count', 'saves_count', 'created_at', 'updated_at']

    def get_author(self, obj):
        profile = getattr(obj.author, 'profile', None)
        request = self.context.get('request')
        is_following = False
        follows_me = False
        if request and request.user.is_authenticated:
            from profiles.models import Follow
            is_following = Follow.objects.filter(follower=request.user, following=obj.author).exists()
            if request.user != obj.author:
                follows_me = Follow.objects.filter(follower=obj.author, following=request.user).exists()
        return {
            'id': obj.author.id,
            'username': obj.author.username,
            'display_name': profile.display_name if profile else obj.author.username,
            'avatar': profile.avatar if profile and profile.avatar else f"https://api.dicebear.com/7.x/avataaars/svg?seed={obj.author.username}",
            'department': profile.department if profile else 'Computer Science & Engineering',
            'academic_year': profile.academic_year if profile else '3rd Year',
            'role': obj.author.role,
            'is_verified': profile.is_verified if profile else True,
            'is_following': is_following,
            'follows_me': follows_me,
        }

    def get_is_liked(self, obj):
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            return PostLike.objects.filter(post=obj, user=request.user).exists()
        return False

    def get_is_saved(self, obj):
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            return SavedPost.objects.filter(post=obj, user=request.user).exists()
        return False

    def get_is_reposted(self, obj):
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            return PostRepost.objects.filter(post=obj, user=request.user).exists()
        return False

    def get_reposted_by(self, obj):
        profile_user = self.context.get('profile_user')
        if not profile_user:
            return None
        repost = PostRepost.objects.filter(post=obj, user=profile_user).first()
        if not repost:
            return None
        profile = getattr(profile_user, 'profile', None)
        return {
            'username': profile_user.username,
            'display_name': profile.display_name if profile and profile.display_name else profile_user.username,
            'reposted_at': repost.created_at,
        }

    def get_top_comments(self, obj):
        comments = obj.comments.filter(parent__isnull=True).select_related('user', 'user__profile').order_by('-created_at')[:4]
        return PostCommentSerializer(comments, many=True).data
