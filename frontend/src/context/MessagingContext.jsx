import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import api, { getAuthToken, getWebSocketUrl } from '../services/api';
import { useAuth } from './AuthContext';

const MessagingContext = createContext(null);

export function MessagingProvider({ children }) {
  const { user } = useAuth();
  const [wsStatus, setWsStatus] = useState('disconnected'); // 'connecting' | 'connected' | 'reconnecting' | 'disconnected'
  const [totalUnreadMessages, setTotalUnreadMessages] = useState(0);
  const [unreadConversationsCount, setUnreadConversationsCount] = useState(0);
  const [notificationUnreadCount, setNotificationUnreadCount] = useState(0);

  const socketRef = useRef(null);
  const listenersRef = useRef(new Set());
  const reconnectTimerRef = useRef(null);
  const heartbeatTimerRef = useRef(null);
  const retryCountRef = useRef(0);
  const isMountedRef = useRef(true);

  const subscribe = useCallback((listener) => {
    listenersRef.current.add(listener);
    return () => {
      listenersRef.current.delete(listener);
    };
  }, []);

  const refreshUnreadSummary = useCallback(async () => {
    const token = getAuthToken();
    if (!token) {
      setTotalUnreadMessages(0);
      setUnreadConversationsCount(0);
      setNotificationUnreadCount(0);
      return;
    }
    try {
      const res = await api.get('/messaging/unread/');
      if (!isMountedRef.current) return;
      setTotalUnreadMessages(Number(res.data?.total_unread_messages ?? 0));
      setUnreadConversationsCount(Number(res.data?.unread_conversations_count ?? 0));
      setNotificationUnreadCount(Number(res.data?.notification_unread_count ?? 0));
    } catch {
      // Ignore transient network errors during summary refresh
    }
  }, []);

  const sendWsEvent = useCallback((payload) => {
    const ws = socketRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const cleanupSocket = () => {
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      if (heartbeatTimerRef.current) {
        clearInterval(heartbeatTimerRef.current);
        heartbeatTimerRef.current = null;
      }
      if (socketRef.current) {
        const prev = socketRef.current;
        socketRef.current = null;
        prev.onopen = null;
        prev.onclose = null;
        prev.onerror = null;
        prev.onmessage = null;
        if (prev.readyState === WebSocket.OPEN || prev.readyState === WebSocket.CONNECTING) {
          prev.close();
        }
      }
    };

    if (!user?.id) {
      cleanupSocket();
      setWsStatus('disconnected');
      setTotalUnreadMessages(0);
      setUnreadConversationsCount(0);
      setNotificationUnreadCount(0);
      return;
    }

    let cancelled = false;

    const connect = () => {
      if (cancelled) return;
      const token = getAuthToken();
      if (!token) {
        setWsStatus('disconnected');
        return;
      }

      setWsStatus((prev) => (prev === 'reconnecting' ? 'reconnecting' : 'connecting'));
      const ws = new WebSocket(getWebSocketUrl(token));
      socketRef.current = ws;

      ws.onopen = () => {
        if (cancelled) {
          ws.close();
          return;
        }
        retryCountRef.current = 0;
        setWsStatus('connected');
        refreshUnreadSummary();

        if (heartbeatTimerRef.current) clearInterval(heartbeatTimerRef.current);
        heartbeatTimerRef.current = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'ping' }));
          }
        }, 25000);
      };

      ws.onmessage = (event) => {
        if (cancelled) return;
        try {
          const data = JSON.parse(event.data);
          const { type, payload } = data;

          if (type === 'connection.ready' || type === 'unread.sync') {
            if (typeof payload?.total_unread_messages === 'number') {
              setTotalUnreadMessages(payload.total_unread_messages);
            }
            if (typeof payload?.unread_conversations_count === 'number') {
              setUnreadConversationsCount(payload.unread_conversations_count);
            }
            if (typeof payload?.notification_unread_count === 'number') {
              setNotificationUnreadCount(payload.notification_unread_count);
            }
          }

          listenersRef.current.forEach((listener) => {
            try {
              listener(data);
            } catch (err) {
              console.error('Messaging listener error:', err);
            }
          });
        } catch {
          // Ignore malformed frame
        }
      };

      ws.onclose = (evt) => {
        if (heartbeatTimerRef.current) {
          clearInterval(heartbeatTimerRef.current);
          heartbeatTimerRef.current = null;
        }
        if (cancelled || evt.code === 4001) {
          setWsStatus('disconnected');
          return;
        }
        setWsStatus('reconnecting');
        const delay = Math.min(15000, 1000 * Math.pow(2, retryCountRef.current));
        retryCountRef.current += 1;
        reconnectTimerRef.current = setTimeout(connect, delay);
      };

      ws.onerror = () => {
        // onclose will trigger reconnection
      };
    };

    refreshUnreadSummary();
    connect();

    return () => {
      cancelled = true;
      cleanupSocket();
    };
  }, [user?.id, refreshUnreadSummary]);

  return (
    <MessagingContext.Provider
      value={{
        wsStatus,
        totalUnreadMessages,
        unreadConversationsCount,
        notificationUnreadCount,
        setNotificationUnreadCount,
        refreshUnreadSummary,
        subscribe,
        sendWsEvent,
      }}
    >
      {children}
    </MessagingContext.Provider>
  );
}

export function useMessaging() {
  const ctx = useContext(MessagingContext);
  if (!ctx) {
    return {
      wsStatus: 'disconnected',
      totalUnreadMessages: 0,
      unreadConversationsCount: 0,
      notificationUnreadCount: 0,
      setNotificationUnreadCount: () => {},
      refreshUnreadSummary: async () => {},
      subscribe: () => () => {},
      sendWsEvent: () => false,
    };
  }
  return ctx;
}

