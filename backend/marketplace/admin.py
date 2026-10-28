from django.contrib import admin
from .models import MarketplaceItem

@admin.register(MarketplaceItem)
class MarketplaceItemAdmin(admin.ModelAdmin):
    list_display = ('title', 'category', 'price', 'condition', 'seller', 'is_sold', 'location_on_campus')
    list_filter = ('category', 'condition', 'is_sold')
    search_fields = ('title', 'description', 'location_on_campus')
