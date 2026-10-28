from rest_framework import serializers
from .models import MarketplaceItem

class MarketplaceItemSerializer(serializers.ModelSerializer):
    seller_name = serializers.CharField(source='seller.profile.display_name', read_only=True)
    seller_avatar = serializers.CharField(source='seller.profile.avatar', read_only=True)
    seller_department = serializers.CharField(source='seller.profile.department', read_only=True)
    seller_year = serializers.CharField(source='seller.profile.academic_year', read_only=True)
    seller_email = serializers.CharField(source='seller.email', read_only=True)

    class Meta:
        model = MarketplaceItem
        fields = [
            'id', 'seller', 'seller_name', 'seller_avatar', 'seller_department',
            'seller_year', 'seller_email', 'title', 'category', 'price',
            'condition', 'description', 'images', 'location_on_campus',
            'is_sold', 'views_count', 'created_at'
        ]
        read_only_fields = ['seller', 'views_count', 'created_at']
