from rest_framework import serializers
from .models import Post, PostLike, PostComment, SavedPost

class PostCommentSerializer(serializers.ModelSerializer):
    author_username = serializers.CharField(source='user.username', read_only=True)
    author_name = serializers.SerializerMethodField()
    author_avatar = serializers.SerializerMethodField()

    class Meta:
        model = PostComment
        fields = ['id', 'user', 'author_username', 'author_name', 'author_avatar', 'content', 'likes_count', 'created_at']
        read_only_fields = ['user', 'created_at', 'likes_count']

    def get_author_name(self, obj):
        if hasattr(obj.user, 'profile'):
            return obj.user.profile.display_name
        return obj.user.username

    def get_author_avatar(self, obj):
        if hasattr(obj.user, 'profile') and obj.user.profile.avatar:
            return obj.user.profile.avatar
        return f"https://api.dicebear.com/7.x/avataaars/svg?seed={obj.user.username}"

class PostSerializer(serializers.ModelSerializer):
    author = serializers.SerializerMethodField()
    is_liked = serializers.SerializerMethodField()
    is_saved = serializers.SerializerMethodField()
    top_comments = serializers.SerializerMethodField()
    community_name = serializers.CharField(source='community.name', read_only=True)

    class Meta:
        model = Post
        fields = [
            'id', 'author', 'content', 'images', 'video_url', 'tags', 'mentions',
            'community', 'community_name', 'poll_question', 'poll_options',
            'likes_count', 'comments_count', 'shares_count', 'saves_count',
            'is_liked', 'is_saved', 'top_comments', 'is_pinned', 'created_at'
        ]
        read_only_fields = ['likes_count', 'comments_count', 'shares_count', 'saves_count', 'created_at']

    def get_author(self, obj):
        profile = getattr(obj.author, 'profile', None)
        request = self.context.get('request')
        is_following = False
        if request and request.user.is_authenticated:
            from profiles.models import Follow
            is_following = Follow.objects.filter(follower=request.user, following=obj.author).exists()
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

    def get_top_comments(self, obj):
        comments = obj.comments.order_by('-created_at')[:4]
        return PostCommentSerializer(comments, many=True).data
