from django.urls import path
from .views import MarketplaceItemListCreateView, MarketplaceItemDetailView

urlpatterns = [
    path('', MarketplaceItemListCreateView.as_view(), name='marketplace-list-create'),
    path('<int:pk>/', MarketplaceItemDetailView.as_view(), name='marketplace-detail'),
]
