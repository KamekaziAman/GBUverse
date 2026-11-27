from django.db.models import Count
from rest_framework import serializers

from accounts.serializers import validate_safe_media_url
from .models import Community, CommunityInvite, CommunityMember, CommunityModerationLog


def get_membership(community, user):
    if not community or not user or not user.is_authenticated:
        return None
    return CommunityMember.objects.filter(community=community, user=user).first()


class CommunityMemberSerializer(serializers.ModelSerializer):
    user_id = serializers.IntegerField(source='user.id', read_only=True)
    username = serializers.CharField(source='user.username', read_only=True)
    email = serializers.EmailField(source='user.email', read_only=True)
    roll_number = serializers.CharField(source='user.roll_number', read_only=True)
    display_name = serializers.SerializerMethodField()
    avatar = serializers.SerializerMethodField()
    department = serializers.SerializerMethodField()
    academic_year = serializers.SerializerMethodField()
    is_verified = serializers.SerializerMethodField()

    class Meta:
        model = CommunityMember
        fields = [
            'id',
            'user_id',
            'username',
            'email',
            'roll_number',
            'display_name',
            'avatar',
            'department',
            'academic_year',
            'is_verified',
            'role',
            'status',
            'is_muted',
            'joined_at',
        ]

    def get_display_name(self, obj):
        profile = getattr(obj.user, 'profile', None)
        return profile.display_name if profile and profile.display_name else obj.user.username

    def get_avatar(self, obj):
        profile = getattr(obj.user, 'profile', None)
        if profile and profile.avatar:
            return profile.avatar
        return f"https://api.dicebear.com/7.x/avataaars/svg?seed={obj.user.username}"

    def get_department(self, obj):
        profile = getattr(obj.user, 'profile', None)
        return profile.department if profile else ''

    def get_academic_year(self, obj):
        profile = getattr(obj.user, 'profile', None)
        return profile.academic_year if profile else ''

    def get_is_verified(self, obj):
        profile = getattr(obj.user, 'profile', None)
        return bool(profile.is_verified) if profile else False


class CommunityModerationLogSerializer(serializers.ModelSerializer):
    actor_username = serializers.CharField(source='actor.username', read_only=True)
    actor_name = serializers.SerializerMethodField()
    target_username = serializers.CharField(source='target_user.username', read_only=True)

    class Meta:
        model = CommunityModerationLog
        fields = [
            'id',
            'action',
            'actor_username',
            'actor_name',
            'target_username',
            'target_post_id',
            'details',
            'created_at',
        ]

    def get_actor_name(self, obj):
        if not obj.actor:
            return 'System'
        profile = getattr(obj.actor, 'profile', None)
        return profile.display_name if profile and profile.display_name else obj.actor.username


class CommunitySerializer(serializers.ModelSerializer):
    is_joined = serializers.SerializerMethodField()
    my_role = serializers.SerializerMethodField()
    my_status = serializers.SerializerMethodField()
    is_muted = serializers.SerializerMethodField()
    members_count = serializers.SerializerMethodField()
    member_avatars = serializers.SerializerMethodField()
    posts_count = serializers.SerializerMethodField()
    pending_requests_count = serializers.SerializerMethodField()
    owner_username = serializers.CharField(source='owner.username', read_only=True)
    my_pending_invite = serializers.SerializerMethodField()

    class Meta:
        model = Community
        fields = [
            'id',
            'name',
            'slug',
            'description',
            'category',
            'icon',
            'color',
            'profile_image',
            'banner_image',
            'tags',
            'rules',
            'privacy',
            'owner_username',
            'members_count',
            'member_avatars',
            'posts_count',
            'is_verified',
            'is_joined',
            'my_role',
            'my_status',
            'is_muted',
            'pending_requests_count',
            'my_pending_invite',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['slug', 'owner_username', 'is_verified', 'created_at', 'updated_at']

    def validate_profile_image(self, value):
        if not value:
            return ''
        return validate_safe_media_url(value, allow_data_image=True)

    def validate_banner_image(self, value):
        if not value:
            return ''
        return validate_safe_media_url(value, allow_data_image=True)

    def validate_tags(self, value):
        if value in (None, ''):
            return []
        if not isinstance(value, list):
            raise serializers.ValidationError('Tags must be a list of strings.')
        cleaned = []
        for tag in value[:10]:
            text = str(tag).strip().lstrip('#')[:30]
            if text and text not in cleaned:
                cleaned.append(text)
        return cleaned

    def validate_rules(self, value):
        if value in (None, ''):
            return []
        if not isinstance(value, list):
            raise serializers.ValidationError('Rules must be a list of strings.')
        return [str(r).strip()[:300] for r in value[:15] if str(r).strip()]

    def _get_my_membership(self, obj):
        request = self.context.get('request')
        if not request or not request.user.is_authenticated:
            return None
        return get_membership(obj, request.user)

    def get_is_joined(self, obj):
        m = self._get_my_membership(obj)
        return bool(m and m.status == 'active')

    def get_my_role(self, obj):
        request = self.context.get('request')
        if request and request.user.is_authenticated and obj.owner_id == request.user.id:
            return 'owner'
        m = self._get_my_membership(obj)
        return m.role if m and m.status == 'active' else None

    def get_my_status(self, obj):
        m = self._get_my_membership(obj)
        return m.status if m else 'none'

    def get_is_muted(self, obj):
        m = self._get_my_membership(obj)
        return bool(m and m.status == 'active' and m.is_muted)

    def get_members_count(self, obj):
        return CommunityMember.objects.filter(community=obj, status='active').count()

    def get_member_avatars(self, obj):
        members = (
            CommunityMember.objects.filter(community=obj, status='active')
            .select_related('user', 'user__profile')
            .order_by('joined_at')[:4]
        )
        avatars = []
        for m in members:
            profile = getattr(m.user, 'profile', None)
            avatars.append({
                'username': m.user.username,
                'display_name': profile.display_name if profile and profile.display_name else m.user.username,
                'avatar': profile.avatar if profile and profile.avatar else f"https://api.dicebear.com/7.x/avataaars/svg?seed={m.user.username}",
            })
        return avatars

    def get_posts_count(self, obj):
        return obj.posts.count()

    def get_pending_requests_count(self, obj):
        role = self.get_my_role(obj)
        if role in {'owner', 'admin', 'moderator'}:
            return CommunityMember.objects.filter(community=obj, status='pending').count()
        return 0

    def get_my_pending_invite(self, obj):
        request = self.context.get('request')
        if not request or not request.user.is_authenticated:
            return False
        return CommunityInvite.objects.filter(community=obj, invitee=request.user, status='pending').exists()
