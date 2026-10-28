from rest_framework import status, views, permissions
from rest_framework.response import Response
from django.shortcuts import get_object_or_404
from django.db.models import Q
from .models import Post, PostLike, PostComment, SavedPost
from .serializers import PostSerializer, PostCommentSerializer
from accounts.models import User

class PostListCreateView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        queryset = Post.objects.all()

        tag = request.query_params.get('tag')
        if tag:
            if not tag.startswith('#'):
                tag = f"#{tag}"
            queryset = queryset.filter(tags__contains=[tag])

        community_id = request.query_params.get('community')
        if community_id:
            queryset = queryset.filter(community_id=community_id)

        author_username = request.query_params.get('author')
        if author_username:
            queryset = queryset.filter(author__username=author_username)

        saved_only = request.query_params.get('saved')
        if saved_only == 'true':
            current_user = request.user if request.user.is_authenticated else User.objects.first()
            if current_user:
                saved_post_ids = SavedPost.objects.filter(user=current_user).values_list('post_id', flat=True)
                queryset = queryset.filter(id__in=saved_post_ids)

        search = request.query_params.get('search')
        if search:
            queryset = queryset.filter(
                Q(content__icontains=search) |
                Q(author__username__icontains=search) |
                Q(tags__icontains=search)
            )

        serializer = PostSerializer(queryset, many=True, context={'request': request})
        return Response(serializer.data)

    def post(self, request):
        author = request.user if request.user.is_authenticated else (
            User.objects.filter(email='jane.cooper@student.gbu.ac.in').first() or User.objects.first()
        )
        data = request.data.copy()
        
        # Parse hashtags from content if not explicitly sent
        content = data.get('content', '')
        extracted_tags = [word for word in content.split() if word.startswith('#')]
        existing_tags = data.get('tags', [])
        combined_tags = list(set(existing_tags + extracted_tags))

        post = Post.objects.create(
            author=author,
            content=content,
            images=data.get('images', []),
            video_url=data.get('video_url', ''),
            tags=combined_tags,
            community_id=data.get('community') if data.get('community') else None,
            poll_question=data.get('poll_question', ''),
            poll_options=data.get('poll_options', [])
        )
        
        # Increment user's profile post count
        if hasattr(author, 'profile'):
            author.profile.posts_count += 1
            author.profile.save()

        serializer = PostSerializer(post, context={'request': request})
        return Response(serializer.data, status=status.HTTP_201_CREATED)

class PostDetailView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request, pk):
        post = get_object_or_404(Post, pk=pk)
        return Response(PostSerializer(post, context={'request': request}).data)

    def delete(self, request, pk):
        post = get_object_or_404(Post, pk=pk)
        current_user = request.user if request.user.is_authenticated else User.objects.first()
        if post.author == current_user or (current_user and current_user.role in ['admin', 'moderator']):
            post.delete()
            return Response({'message': 'Post deleted successfully'}, status=status.HTTP_204_NO_CONTENT)
        return Response({'error': 'Permission denied'}, status=status.HTTP_403_FORBIDDEN)

class ToggleLikeView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request, pk):
        post = get_object_or_404(Post, pk=pk)
        user = request.user if request.user.is_authenticated else (
            User.objects.filter(email='jane.cooper@student.gbu.ac.in').first() or User.objects.first()
        )

        like, created = PostLike.objects.get_or_create(post=post, user=user)
        if not created:
            like.delete()
            if post.likes_count > 0:
                post.likes_count -= 1
                post.save()
            return Response({'liked': False, 'likes_count': post.likes_count})
        else:
            post.likes_count += 1
            post.save()
            return Response({'liked': True, 'likes_count': post.likes_count})

class ToggleSaveView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request, pk):
        post = get_object_or_404(Post, pk=pk)
        user = request.user if request.user.is_authenticated else (
            User.objects.filter(email='jane.cooper@student.gbu.ac.in').first() or User.objects.first()
        )

        save_obj, created = SavedPost.objects.get_or_create(post=post, user=user)
        if not created:
            save_obj.delete()
            if post.saves_count > 0:
                post.saves_count -= 1
                post.save()
            return Response({'saved': False, 'saves_count': post.saves_count})
        else:
            post.saves_count += 1
            post.save()
            return Response({'saved': True, 'saves_count': post.saves_count})

class PostCommentListCreateView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request, pk):
        post = get_object_or_404(Post, pk=pk)
        comments = post.comments.all()
        return Response(PostCommentSerializer(comments, many=True).data)

    def post(self, request, pk):
        post = get_object_or_404(Post, pk=pk)
        user = request.user if request.user.is_authenticated else (
            User.objects.filter(email='jane.cooper@student.gbu.ac.in').first() or User.objects.first()
        )
        content = request.data.get('content', '').strip()
        if not content:
            return Response({'error': 'Comment content cannot be empty'}, status=status.HTTP_400_BAD_REQUEST)

        comment = PostComment.objects.create(post=post, user=user, content=content)
        post.comments_count += 1
        post.save()

        return Response(PostCommentSerializer(comment).data, status=status.HTTP_201_CREATED)

class VotePollView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request, pk):
        post = get_object_or_404(Post, pk=pk)
        option_id = request.data.get('option_id')
        user = request.user if request.user.is_authenticated else (
            User.objects.filter(email='jane.cooper@student.gbu.ac.in').first() or User.objects.first()
        )
        user_identifier = user.username if user else 'anonymous'

        options = post.poll_options or []
        for opt in options:
            voters = opt.get('voters', [])
            if str(opt.get('id')) == str(option_id):
                if user_identifier not in voters:
                    voters.append(user_identifier)
                    opt['votes'] = opt.get('votes', 0) + 1
                    opt['voters'] = voters
            else:
                # Remove if single choice
                if user_identifier in voters:
                    voters.remove(user_identifier)
                    opt['votes'] = max(0, opt.get('votes', 1) - 1)
                    opt['voters'] = voters
        
        post.poll_options = options
        post.save()
        return Response({'poll_options': post.poll_options})
