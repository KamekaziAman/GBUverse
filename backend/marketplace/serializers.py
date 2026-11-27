from rest_framework import serializers
from accounts.serializers import validate_safe_media_url
from .models import MarketplaceItem

class MarketplaceItemSerializer(serializers.ModelSerializer):
    seller_username = serializers.CharField(source='seller.username', read_only=True)
    seller_name = serializers.CharField(source='seller.profile.display_name', read_only=True)
    seller_avatar = serializers.CharField(source='seller.profile.avatar', read_only=True)
    seller_department = serializers.CharField(source='seller.profile.department', read_only=True)
    seller_year = serializers.CharField(source='seller.profile.academic_year', read_only=True)
    seller_email = serializers.CharField(source='seller.email', read_only=True)

    class Meta:
        model = MarketplaceItem
        fields = [
            'id', 'seller', 'seller_username', 'seller_name', 'seller_avatar', 'seller_department',
            'seller_year', 'seller_email', 'title', 'category', 'price',
            'condition', 'description', 'images', 'location_on_campus',
            'is_sold', 'views_count', 'created_at'
        ]
        read_only_fields = ['seller', 'views_count', 'created_at']

    def validate_images(self, value):
        if value is None:
            return []
        if not isinstance(value, list):
            raise serializers.ValidationError("Images must be a list of image URLs or data URIs.")
        if len(value) > 5:
            raise serializers.ValidationError("You can attach up to 5 images per listing.")
        return [validate_safe_media_url(img, allow_data_image=True) for img in value if img]
