from rest_framework import status, views, permissions
from rest_framework.response import Response
from django.shortcuts import get_object_or_404
from django.db.models import Q
from .models import MarketplaceItem
from .serializers import MarketplaceItemSerializer
from accounts.models import User

class MarketplaceItemListCreateView(views.APIView):
    permission_classes = [permissions.AllowAny]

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
        if max_price:
            queryset = queryset.filter(price__lte=float(max_price))
        if search:
            queryset = queryset.filter(Q(title__icontains=search) | Q(description__icontains=search))

        serializer = MarketplaceItemSerializer(queryset, many=True)
        return Response(serializer.data)

    def post(self, request):
        user = request.user if request.user.is_authenticated else (
            User.objects.filter(email='jane.cooper@student.gbu.ac.in').first() or User.objects.first()
        )
        serializer = MarketplaceItemSerializer(data=request.data)
        if serializer.is_valid():
            item = serializer.save(seller=user)
            return Response(MarketplaceItemSerializer(item).data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class MarketplaceItemDetailView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request, pk):
        item = get_object_or_404(MarketplaceItem, pk=pk)
        item.views_count += 1
        item.save()
        return Response(MarketplaceItemSerializer(item).data)

    def patch(self, request, pk):
        item = get_object_or_404(MarketplaceItem, pk=pk)
        serializer = MarketplaceItemSerializer(item, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
