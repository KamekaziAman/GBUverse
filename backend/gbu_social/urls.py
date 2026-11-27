from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static
from .api_views import GlobalSearchView, AIRecommendationsView

urlpatterns = [
    path('admin/', admin.site.urls),
    
    # Core API Endpoints
    path('api/auth/', include('accounts.urls')),
    path('api/profiles/', include('profiles.urls')),
    path('api/posts/', include('posts.urls')),
    path('api/communities/', include('communities.urls')),
    path('api/events/', include('events.urls')),
    path('api/notices/', include('notices.urls')),
    path('api/library/', include('library.urls')),
    path('api/marketplace/', include('marketplace.urls')),
    path('api/campus/', include('campus.urls')),
    path('api/notifications/', include('notifications.urls')),
    path('api/moderation/', include('moderation.urls')),
    path('api/messaging/', include('messaging.urls')),
    path('api/timetable/', include('timetable.urls')),
    
    # Global Search & AI Recommendations
    path('api/search/', GlobalSearchView.as_view(), name='global-search'),
    path('api/recommendations/', AIRecommendationsView.as_view(), name='ai-recommendations'),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
