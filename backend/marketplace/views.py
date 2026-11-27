from decimal import Decimal, InvalidOperation
from rest_framework import status, views, permissions
from rest_framework.response import Response
from django.shortcuts import get_object_or_404
from django.db.models import Q
from .models import MarketplaceItem
from .serializers import MarketplaceItemSerializer


class MarketplaceItemListCreateView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        category = request.query_params.get('category')
        search = request.query_params.get('search')
        condition = request.query_params.get('condition')
        max_price = request.query_params.get('max_price')

        queryset = MarketplaceItem.objects.filter(is_sold=False)

        if category and category != 'all':
            queryset = queryset.filter(category=category)
        if condition and condition != 'all':
            queryset = queryset.filter(condition=condition)
        if max_price is not None and max_price != '':
            try:
                parsed_price = Decimal(str(max_price))
                if parsed_price < 0:
                    return Response({'error': 'max_price must be non-negative.'}, status=status.HTTP_400_BAD_REQUEST)
            except (InvalidOperation, ValueError, TypeError):
                return Response({'error': 'max_price must be a valid number.'}, status=status.HTTP_400_BAD_REQUEST)
            queryset = queryset.filter(price__lte=parsed_price)
        if search:
            queryset = queryset.filter(Q(title__icontains=search) | Q(description__icontains=search))

        serializer = MarketplaceItemSerializer(queryset, many=True)
        return Response(serializer.data)

    def post(self, request):
        serializer = MarketplaceItemSerializer(data=request.data)
        if serializer.is_valid():
            item = serializer.save(seller=request.user)
            return Response(MarketplaceItemSerializer(item).data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class MarketplaceItemDetailView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk):
        item = get_object_or_404(MarketplaceItem, pk=pk)
        item.views_count += 1
        item.save(update_fields=['views_count'])
        return Response(MarketplaceItemSerializer(item).data)

    def patch(self, request, pk):
        item = get_object_or_404(MarketplaceItem, pk=pk)
        if item.seller != request.user and request.user.role not in ['admin', 'moderator']:
            return Response({'error': 'Only the seller can modify this listing.'}, status=status.HTTP_403_FORBIDDEN)
        serializer = MarketplaceItemSerializer(item, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    def delete(self, request, pk):
        item = get_object_or_404(MarketplaceItem, pk=pk)
        if item.seller != request.user and request.user.role not in ['admin', 'moderator']:
            return Response({'error': 'Only the seller can delete this listing.'}, status=status.HTTP_403_FORBIDDEN)
        item.delete()
        return Response({'message': 'Listing deleted'}, status=status.HTTP_204_NO_CONTENT)
