from django.contrib import admin
from .models import Post, PostComment, PostLike, SavedPost, PostRepost

@admin.register(Post)
class PostAdmin(admin.ModelAdmin):
    list_display = ('id', 'author', 'content_snippet', 'likes_count', 'comments_count', 'created_at')
    search_fields = ('content', 'author__username', 'tags')
    
    def content_snippet(self, obj):
        return obj.content[:50] + '...' if len(obj.content) > 50 else obj.content

admin.site.register(PostComment)
admin.site.register(PostLike)
admin.site.register(SavedPost)
admin.site.register(PostRepost)
