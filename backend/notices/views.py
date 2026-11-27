from django.core.cache import cache
from django.core.paginator import Paginator
from django.shortcuts import get_object_or_404
from rest_framework import permissions, views
from rest_framework.response import Response

from .models import Notice
from .serializers import NoticeSerializer
from .sync import (
    GBU_NOTICES_SOURCE_URL,
    NOTICES_CACHE_KEY,
    SYNC_INTERVAL_SECONDS,
    get_sync_state,
    sync_gbu_notices,
)


class NoticeListView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        sync_gbu_notices(force=False)
        state = get_sync_state()

        cached_data = cache.get(NOTICES_CACHE_KEY)
        if cached_data is None:
            queryset = Notice.objects.exclude(external_key='').order_by('-published_date', '-created_at')
            cached_data = NoticeSerializer(queryset, many=True).data
            cache.set(NOTICES_CACHE_KEY, cached_data, timeout=SYNC_INTERVAL_SECONDS)

        notices = cached_data
        category = (request.query_params.get('category') or '').strip().lower()
        search = (request.query_params.get('search') or '').strip().lower()
        limit = request.query_params.get('limit')

        if category and category != 'all':
            notices = [n for n in notices if n.get('category') == category]

        if search:
            notices = [n for n in notices if search in (n.get('title') or '').lower()]

        total_count = len(notices)
        pagination = None
        if limit and str(limit).isdigit():
            notices = notices[:int(limit)]
        elif request.query_params.get('page') is not None or request.query_params.get('page_size') is not None:
            raw_page = request.query_params.get('page', '1')
            raw_size = request.query_params.get('page_size', '5')
            page_num = int(raw_page) if str(raw_page).isdigit() and int(raw_page) > 0 else 1
            page_size = int(raw_size) if str(raw_size).isdigit() and int(raw_size) > 0 else 5
            page_size = min(page_size, 50)

            paginator = Paginator(notices, page_size)
            page_obj = paginator.get_page(page_num)
            notices = list(page_obj.object_list)
            pagination = {
                'page': page_obj.number,
                'page_size': page_size,
                'total_pages': paginator.num_pages,
                'total_count': total_count,
                'has_next': page_obj.has_next(),
                'has_previous': page_obj.has_previous(),
            }

        return Response({
            'notices': notices,
            'total_count': total_count,
            'pagination': pagination,
            'sync': {
                'source_url': state.source_url or GBU_NOTICES_SOURCE_URL,
                'last_synced_at': state.last_synced_at.isoformat() if state.last_synced_at else None,
                'status': state.last_status,
                'error': state.last_error,
            },
        })


class NoticeDetailView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk):
        notice = get_object_or_404(Notice, pk=pk)
        return Response(NoticeSerializer(notice).data)


class NoticeSyncView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        result = sync_gbu_notices(force=True)
        return Response({
            'synced': result.get('synced', False),
            'status': result.get('status'),
            'error': result.get('error', ''),
            'total_notices': result.get('total_notices', 0),
            'last_synced_at': result['last_synced_at'].isoformat() if result.get('last_synced_at') else None,
        })
