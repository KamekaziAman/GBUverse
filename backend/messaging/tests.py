from asgiref.sync import async_to_sync
from channels.testing import WebsocketCommunicator
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TransactionTestCase
from rest_framework import status
from rest_framework.test import APIClient

from accounts.authentication import generate_jwt_token
from accounts.models import User
from gbu_social.asgi import application
from moderation.models import UserBlock
from notifications.models import Notification
from profiles.models import Follow, Profile
from .models import Conversation, ConversationParticipant, Message


class MessagingSystemTests(TransactionTestCase):
    def setUp(self):
        self.client = APIClient()
        self.u1 = User.objects.create_user(
            username='jane.cooper',
            email='jane.cooper@student.gbu.ac.in',
            password='password123',
            roll_number='23/BCSE/084',
            is_email_verified=True,
        )
        Profile.objects.create(user=self.u1, display_name='Jane Cooper', department='CSE', academic_year='3rd Year', is_onboarded=True)

        self.u2 = User.objects.create_user(
            username='riya.sharma',
            email='riya.sharma@student.gbu.ac.in',
            password='password123',
            roll_number='23/BCSE/112',
            is_email_verified=True,
        )
        Profile.objects.create(user=self.u2, display_name='Riya Sharma', department='CSE', academic_year='3rd Year', is_onboarded=True)

        self.u3 = User.objects.create_user(
            username='amit.singh',
            email='amit.singh@student.gbu.ac.in',
            password='password123',
            roll_number='24/BECE/042',
            is_email_verified=True,
        )
        Profile.objects.create(user=self.u3, display_name='Amit Singh', department='ECE', academic_year='2nd Year', is_onboarded=True)

        self.t1 = generate_jwt_token(self.u1)
        self.t2 = generate_jwt_token(self.u2)
        self.t3 = generate_jwt_token(self.u3)

        # Mutual follow between u1 and u2 (required for messaging)
        Follow.objects.create(follower=self.u1, following=self.u2)
        Follow.objects.create(follower=self.u2, following=self.u1)

    def _auth(self, token):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')

    def test_direct_conversation_dedup_self_prevention_and_unauthorized_access(self):
        self._auth(self.t1)

        # Cannot message self
        self_res = self.client.post('/api/messaging/conversations/direct/', {'username': 'jane.cooper'}, format='json')
        self.assertEqual(self_res.status_code, status.HTTP_400_BAD_REQUEST)

        # Cannot DM u3 without mutual follow (0-way or 1-way only -> 403)
        self.assertEqual(
            self.client.post('/api/messaging/conversations/direct/', {'username': 'amit.singh'}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        one_way = Follow.objects.create(follower=self.u1, following=self.u3)
        self.assertEqual(
            self.client.post('/api/messaging/conversations/direct/', {'username': 'amit.singh'}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        one_way.delete()

        # /api/messaging/users/ only returns mutual followers (u2 shown, u3 hidden)
        search_users = self.client.get('/api/messaging/users/')
        self.assertEqual(search_users.status_code, status.HTTP_200_OK)
        self.assertEqual([u['username'] for u in search_users.data], ['riya.sharma'])

        # Create DM with u2 (mutual followers)
        r1 = self.client.post('/api/messaging/conversations/direct/', {'username': 'riya.sharma'}, format='json')
        self.assertEqual(r1.status_code, status.HTTP_201_CREATED)
        conv_id = r1.data['conversation']['id']

        # Re-initializing DM from u2 returns same conversation (no duplicate)
        self._auth(self.t2)
        r2 = self.client.post('/api/messaging/conversations/direct/', {'user_id': self.u1.id}, format='json')
        self.assertEqual(r2.status_code, status.HTTP_200_OK)
        self.assertEqual(r2.data['conversation']['id'], conv_id)
        self.assertEqual(Conversation.objects.filter(conversation_type='direct').count(), 1)

        # u3 is NOT a participant -> 403 on read/send
        self._auth(self.t3)
        self.assertEqual(self.client.get(f'/api/messaging/conversations/{conv_id}/messages/').status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(
            self.client.post(f'/api/messaging/conversations/{conv_id}/messages/', {'content': 'intrusion'}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )

    def test_messages_pagination_idempotency_reply_edit_delete_reactions_and_search(self):
        self._auth(self.t1)
        conv_id = self.client.post('/api/messaging/conversations/direct/', {'user_id': self.u2.id}, format='json').data['conversation']['id']

        # Send 5 messages + idempotent retry check
        for i in range(5):
            res = self.client.post(
                f'/api/messaging/conversations/{conv_id}/messages/',
                {'content': f'Hello #{i}', 'client_msg_id': f'cid-{i}'},
                format='json',
            )
            self.assertEqual(res.status_code, status.HTTP_201_CREATED)

        dup = self.client.post(
            f'/api/messaging/conversations/{conv_id}/messages/',
            {'content': 'Hello #0', 'client_msg_id': 'cid-0'},
            format='json',
        )
        self.assertEqual(dup.status_code, status.HTTP_200_OK)
        self.assertEqual(Message.objects.filter(conversation_id=conv_id).count(), 5)

        # Cursor pagination (limit=3)
        page1 = self.client.get(f'/api/messaging/conversations/{conv_id}/messages/?limit=3')
        self.assertEqual(page1.status_code, status.HTTP_200_OK)
        self.assertTrue(page1.data['has_more'])
        self.assertEqual([m['content'] for m in page1.data['messages']], ['Hello #2', 'Hello #3', 'Hello #4'])

        page2 = self.client.get(f"/api/messaging/conversations/{conv_id}/messages/?limit=3&before={page1.data['next_cursor']}")
        self.assertFalse(page2.data['has_more'])
        self.assertEqual([m['content'] for m in page2.data['messages']], ['Hello #0', 'Hello #1'])

        # u2 has 5 unread messages, and DMs do NOT create bell notifications
        self._auth(self.t2)
        unread = self.client.get('/api/messaging/unread/')
        self.assertEqual(unread.data['total_unread_messages'], 5)
        self.assertFalse(Notification.objects.filter(recipient=self.u2, notification_type='message').exists())
        bell = self.client.get('/api/notifications/')
        self.assertEqual(bell.data['unread_count'], 0)
        self.assertEqual(bell.data['notifications'], [])

        # u2 replies & reacts to msg
        target_msg_id = page1.data['messages'][-1]['id']
        reply_res = self.client.post(
            f'/api/messaging/conversations/{conv_id}/messages/',
            {'content': 'Replying to #4', 'reply_to_id': target_msg_id},
            format='json',
        )
        self.assertEqual(reply_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(reply_res.data['reply_to']['id'], target_msg_id)

        react_res = self.client.post(f'/api/messaging/messages/{target_msg_id}/react/', {'emoji': '🔥'}, format='json')
        self.assertTrue(react_res.data['reacted'])
        self.assertEqual(react_res.data['message']['reactions'][0]['emoji'], '🔥')

        # u2 marks conversation read -> unread & message notification cleared
        self.client.post(f'/api/messaging/conversations/{conv_id}/read/')
        self.assertEqual(self.client.get('/api/messaging/unread/').data['total_unread_messages'], 0)
        self.assertFalse(Notification.objects.filter(recipient=self.u2, notification_type='message', is_read=False).exists())

        # u2 cannot edit/delete u1's message
        self.assertEqual(self.client.patch(f'/api/messaging/messages/{target_msg_id}/', {'content': 'hack'}, format='json').status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.delete(f'/api/messaging/messages/{target_msg_id}/').status_code, status.HTTP_403_FORBIDDEN)

        # u1 edits and then deletes own message
        self._auth(self.t1)
        edit_res = self.client.patch(f'/api/messaging/messages/{target_msg_id}/', {'content': 'Edited #4'}, format='json')
        self.assertEqual(edit_res.status_code, status.HTTP_200_OK)
        self.assertTrue(edit_res.data['is_edited'])
        self.assertEqual(edit_res.data['content'], 'Edited #4')

        # Search within conversation
        search_res = self.client.get(f'/api/messaging/conversations/{conv_id}/messages/?q=Edited')
        self.assertEqual(len(search_res.data['messages']), 1)

        del_res = self.client.delete(f'/api/messaging/messages/{target_msg_id}/')
        self.assertEqual(del_res.status_code, status.HTTP_200_OK)
        self.assertTrue(del_res.data['is_deleted'])

    def test_attachment_security_validation(self):
        self._auth(self.t1)
        conv_id = self.client.post('/api/messaging/conversations/direct/', {'user_id': self.u2.id}, format='json').data['conversation']['id']

        bad_exe = SimpleUploadedFile('payload.exe', b'MZ\x90\x00evil', content_type='application/octet-stream')
        self.assertEqual(
            self.client.post(f'/api/messaging/conversations/{conv_id}/attachments/', {'file': bad_exe}).status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        bad_html = SimpleUploadedFile('xss.txt', b'<script>alert(1)</script>', content_type='text/plain')
        # .txt is allowed as plain text because React renders safely and Content-Type is text/plain,
        # whereas .html/.svg is rejected
        bad_svg = SimpleUploadedFile('xss.svg', b'<svg onload=alert(1)>', content_type='image/svg+xml')
        self.assertEqual(
            self.client.post(f'/api/messaging/conversations/{conv_id}/attachments/', {'file': bad_svg}).status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        pdf = SimpleUploadedFile('notes.pdf', b'%PDF-1.4\n%sample', content_type='application/pdf')
        up_res = self.client.post(f'/api/messaging/conversations/{conv_id}/attachments/', {'file': pdf})
        self.assertEqual(up_res.status_code, status.HTTP_201_CREATED)
        att_id = up_res.data['id']

        msg_res = self.client.post(
            f'/api/messaging/conversations/{conv_id}/messages/',
            {'content': 'Here are the notes', 'attachment_ids': [att_id]},
            format='json',
        )
        self.assertEqual(msg_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(len(msg_res.data['attachments']), 1)

    def test_group_management_mute_archive_and_blocking(self):
        self._auth(self.t1)
        g_res = self.client.post(
            '/api/messaging/conversations/group/',
            {'title': 'SOICT Project', 'description': 'Minor project', 'member_ids': [self.u2.id]},
            format='json',
        )
        self.assertEqual(g_res.status_code, status.HTTP_201_CREATED)
        gid = g_res.data['conversation']['id']

        # u2 (member) cannot add u3
        self._auth(self.t2)
        self.assertEqual(
            self.client.post(f'/api/messaging/conversations/{gid}/members/', {'action': 'add', 'user_id': self.u3.id}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # u1 (owner) cannot add non-mutual u3; once mutual, adding succeeds
        self._auth(self.t1)
        self.assertEqual(
            self.client.post(f'/api/messaging/conversations/{gid}/members/', {'action': 'add', 'user_id': self.u3.id}, format='json').status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        Follow.objects.create(follower=self.u1, following=self.u3)
        Follow.objects.create(follower=self.u3, following=self.u1)
        add_res = self.client.post(f'/api/messaging/conversations/{gid}/members/', {'action': 'add', 'user_id': self.u3.id}, format='json')
        self.assertEqual(add_res.status_code, status.HTTP_200_OK)
        self.assertEqual(add_res.data['members_count'], 3)

        role_res = self.client.post(f'/api/messaging/conversations/{gid}/members/', {'action': 'role', 'user_id': self.u2.id, 'role': 'admin'}, format='json')
        self.assertEqual(role_res.status_code, status.HTTP_200_OK)

        # Mute & archive preference
        pref_res = self.client.post(f'/api/messaging/conversations/{gid}/preferences/', {'is_muted': True, 'is_archived': True}, format='json')
        self.assertTrue(pref_res.data['my_membership']['is_muted'])
        self.assertTrue(pref_res.data['my_membership']['is_archived'])

        # Blocking prevents DM sending
        dm_id = self.client.post('/api/messaging/conversations/direct/', {'user_id': self.u2.id}, format='json').data['conversation']['id']
        self.client.post(f'/api/messaging/conversations/{dm_id}/messages/', {'content': 'before delete'}, format='json')

        # Delete chat permanently deletes DM from both sides
        del_chat = self.client.delete(f'/api/messaging/conversations/{dm_id}/')
        self.assertEqual(del_chat.status_code, status.HTTP_200_OK)
        self.assertTrue(del_chat.data['deleted'])
        self.assertTrue(del_chat.data['deleted_for_all'])
        u1_convs = self.client.get('/api/messaging/conversations/').data['conversations']
        self.assertFalse(any(c['id'] == dm_id for c in u1_convs))

        self._auth(self.t2)
        u2_convs = self.client.get('/api/messaging/conversations/').data['conversations']
        self.assertFalse(any(c['id'] == dm_id for c in u2_convs))

        # Re-create DM before blocking assertions
        self._auth(self.t1)
        dm_id = self.client.post('/api/messaging/conversations/direct/', {'user_id': self.u2.id}, format='json').data['conversation']['id']

        self.client.post('/api/moderation/block/riya.sharma/')
        self.assertEqual(
            self.client.post(f'/api/messaging/conversations/{dm_id}/messages/', {'content': 'blocked test'}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self._auth(self.t2)
        self.assertEqual(
            self.client.post(f'/api/messaging/conversations/{dm_id}/messages/', {'content': 'blocked reply'}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )

    def test_websocket_auth_and_realtime_messaging_across_two_users(self):
        # Create DM first
        self._auth(self.t1)
        conv_id = self.client.post('/api/messaging/conversations/direct/', {'user_id': self.u2.id}, format='json').data['conversation']['id']

        async def run_ws_flow():
            valid_headers = [(b'origin', b'http://localhost:5173')]
            bad_origin_headers = [(b'origin', b'http://evil.example.com')]

            # Evil origin rejected
            evil_comm = WebsocketCommunicator(application, f'/ws/messaging/?token={self.t1}', headers=bad_origin_headers)
            evil_ok, _ = await evil_comm.connect()
            self.assertFalse(evil_ok)

            # Unauthenticated WS rejected
            anon_comm = WebsocketCommunicator(application, '/ws/messaging/', headers=valid_headers)
            connected, _ = await anon_comm.connect()
            self.assertFalse(connected)

            c1 = WebsocketCommunicator(application, f'/ws/messaging/?token={self.t1}', headers=valid_headers)
            c2 = WebsocketCommunicator(application, f'/ws/messaging/?token={self.t2}', headers=valid_headers)
            ok1, _ = await c1.connect()
            ok2, _ = await c2.connect()
            self.assertTrue(ok1)
            self.assertTrue(ok2)

            ready1 = await c1.receive_json_from()
            ready2 = await c2.receive_json_from()
            self.assertEqual(ready1['type'], 'connection.ready')
            self.assertEqual(ready2['type'], 'connection.ready')

            # c1 starts typing
            await c1.send_json_to({'type': 'typing.start', 'conversation_id': conv_id})
            received_typing = False
            for _ in range(6):
                evt = await c2.receive_json_from()
                if evt['type'] == 'typing.update' and evt['payload']['is_typing']:
                    received_typing = True
                    break
            self.assertTrue(received_typing)

            # c1 sends real-time message over WS
            await c1.send_json_to({
                'type': 'message.send',
                'conversation_id': conv_id,
                'content': 'Realtime WS ping!',
                'client_msg_id': 'ws-msg-1',
            })

            got_msg_c2 = False
            msg_id = None
            for _ in range(6):
                evt = await c2.receive_json_from()
                if evt['type'] == 'message.new':
                    got_msg_c2 = True
                    msg_id = evt['payload']['message']['id']
                    self.assertEqual(evt['payload']['message']['content'], 'Realtime WS ping!')
                    break
            self.assertTrue(got_msg_c2)

            # c2 marks read -> c1 gets read.receipt
            await c2.send_json_to({'type': 'conversation.read', 'conversation_id': conv_id, 'message_id': msg_id})
            got_receipt = False
            for _ in range(6):
                evt = await c1.receive_json_from()
                if evt['type'] == 'read.receipt':
                    got_receipt = True
                    self.assertEqual(evt['payload']['last_read_message_id'], msg_id)
                    break
            self.assertTrue(got_receipt)

            await c1.disconnect()
            await c2.disconnect()

        async_to_sync(run_ws_flow)()

