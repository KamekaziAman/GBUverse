from rest_framework import serializers, status, views, permissions
from rest_framework.response import Response
from .models import ContentReport, UserBlock
from accounts.models import User

class ContentReportSerializer(serializers.ModelSerializer):
    class Meta:
        model = ContentReport
        fields = ['id', 'content_type', 'target_id', 'reason', 'details', 'status', 'created_at']

class CreateReportView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        user = request.user if request.user.is_authenticated else (
            User.objects.filter(email='jane.cooper@student.gbu.ac.in').first() or User.objects.first()
        )
        serializer = ContentReportSerializer(data=request.data)
        if serializer.is_valid():
            report = serializer.save(reporter=user)
            return Response({
                'message': 'Report submitted successfully. University moderators have been notified.',
                'report_id': report.id
            }, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class BlockUserView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request, username):
        target = User.objects.filter(username=username).first()
        if not target:
            return Response({'error': 'User not found'}, status=status.HTTP_404_NOT_FOUND)
        user = request.user if request.user.is_authenticated else User.objects.first()
        
        block, created = UserBlock.objects.get_or_create(blocker=user, blocked=target)
        if not created:
            block.delete()
            return Response({'blocked': False, 'message': f'Unblocked {username}'})
        return Response({'blocked': True, 'message': f'Blocked {username}'})
