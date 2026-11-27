from rest_framework import views, permissions
from rest_framework.response import Response
from django.shortcuts import get_object_or_404
from .models import Event, EventRegistration
from .serializers import EventSerializer


class EventListView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        featured = request.query_params.get('featured')
        category = request.query_params.get('category')
        queryset = Event.objects.all()

        if featured == 'true':
            queryset = queryset.filter(is_featured_campus=True)
        if category and category != 'all':
            queryset = queryset.filter(category=category)

        serializer = EventSerializer(queryset, many=True, context={'request': request})
        return Response(serializer.data)


class EventDetailView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk):
        event = get_object_or_404(Event, pk=pk)
        return Response(EventSerializer(event, context={'request': request}).data)


class ToggleEventRegistrationView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        event = get_object_or_404(Event, pk=pk)
        reg, created = EventRegistration.objects.get_or_create(event=event, user=request.user)
        if not created:
            reg.delete()
            if event.attendees_count > 0:
                event.attendees_count -= 1
                event.save(update_fields=['attendees_count'])
            return Response({'registered': False, 'attendees_count': event.attendees_count, 'message': 'Registration cancelled'})
        else:
            event.attendees_count += 1
            event.save(update_fields=['attendees_count'])
            return Response({
                'registered': True,
                'attendees_count': event.attendees_count,
                'ticket_code': str(reg.ticket_code)[:8].upper(),
                'message': f'Successfully registered for {event.title}!'
            })
