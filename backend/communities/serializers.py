from rest_framework import serializers
from .models import Community, CommunityMember

class CommunitySerializer(serializers.ModelSerializer):
    is_joined = serializers.SerializerMethodField()

    class Meta:
        model = Community
        fields = [
            'id', 'name', 'slug', 'description', 'category', 'icon', 'color',
            'banner_image', 'members_count', 'is_verified', 'is_joined', 'created_at'
        ]

    def get_is_joined(self, obj):
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            return CommunityMember.objects.filter(community=obj, user=request.user).exists()
        return False
