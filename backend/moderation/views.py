from rest_framework import serializers, status, views, permissions
from rest_framework.response import Response
from .models import ContentReport, UserBlock
from accounts.models import User


class ContentReportSerializer(serializers.ModelSerializer):
    class Meta:
        model = ContentReport
        fields = ['id', 'content_type', 'target_id', 'reason', 'details', 'status', 'created_at']
        read_only_fields = ['id', 'status', 'created_at']


class CreateReportView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = ContentReportSerializer(data=request.data)
        if serializer.is_valid():
            report = serializer.save(reporter=request.user)
            return Response({
                'message': 'Report submitted successfully. University moderators have been notified.',
                'report_id': report.id
            }, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class BlockUserView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, username):
        target = User.objects.filter(username__iexact=username).first()
        if not target:
            return Response({'error': 'User not found'}, status=status.HTTP_404_NOT_FOUND)
        if target == request.user:
            return Response({'error': 'Cannot block yourself'}, status=status.HTTP_400_BAD_REQUEST)

        block, created = UserBlock.objects.get_or_create(blocker=request.user, blocked=target)
        if not created:
            block.delete()
            is_blocked = False
            msg = f'Unblocked {username}'
        else:
            is_blocked = True
            msg = f'Blocked {username}'

        try:
            from messaging.realtime import broadcast_to_users
            broadcast_to_users(
                [request.user.id, target.id],
                'block.updated',
                {
                    'blocker_id': request.user.id,
                    'blocked_id': target.id,
                    'blocked': is_blocked,
                },
            )
        except Exception:
            pass

        return Response({'blocked': is_blocked, 'message': msg})


class BlockedUsersListView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        blocks = UserBlock.objects.filter(blocker=request.user).select_related('blocked', 'blocked__profile')
        return Response([
            {
                'id': b.blocked_id,
                'username': b.blocked.username,
                'display_name': getattr(getattr(b.blocked, 'profile', None), 'display_name', '') or b.blocked.username,
                'avatar': getattr(getattr(b.blocked, 'profile', None), 'avatar', '') or '',
                'created_at': b.created_at.isoformat(),
            }
            for b in blocks
        ])
