import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useAuth } from './AuthContext';
import api from '../utils/api';
import toast from 'react-hot-toast';

const NotificationContext = createContext(null);

export function NotificationProvider({ children }) {
  const { user, token } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [connected, setConnected] = useState(false);

  const fetchNotifications = useCallback(async () => {
    if (!token || !user) return;
    try {
      const r = await api.get('/notifications');
      setNotifications(r.data.notifications || []);
      setUnreadCount(r.data.unread_count || 0);
    } catch { /* ignore */ }
  }, [token, user]);

  useEffect(() => {
    if (!token || !user) {
      setNotifications([]);
      setUnreadCount(0);
      setConnected(false);
      return;
    }

    fetchNotifications();

    const streamUrl = `/api/notifications/stream?token=${encodeURIComponent(token)}`;
    const es = new EventSource(streamUrl);

    es.addEventListener('connected', () => setConnected(true));
    es.addEventListener('notification', (event) => {
      try {
        const incoming = JSON.parse(event.data);
        setNotifications(prev => [incoming, ...prev].slice(0, 50));
        setUnreadCount(prev => prev + 1);

        if (incoming.severity === 'critical') {
          toast.error(`${incoming.title}: ${incoming.message}`, { duration: 6000 });
        } else if (incoming.severity === 'warning') {
          toast(`${incoming.title}: ${incoming.message}`, { icon: '⚠️', duration: 4500 });
        } else {
          toast.success(incoming.title, { duration: 3000 });
        }
      } catch { /* ignore */ }
    });

    es.onerror = () => {
      setConnected(false);
    };

    return () => {
      es.close();
      setConnected(false);
    };
  }, [token, user, fetchNotifications]);

  const markAsRead = async (id) => {
    try {
      await api.put(`/notifications/${id}/read`);
      setNotifications(prev => prev.map(n => (n.id === id ? { ...n, is_read: 1 } : n)));
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch { /* ignore */ }
  };

  const markAsUnread = async (id) => {
    try {
      await api.put(`/notifications/${id}/unread`);
      setNotifications(prev => prev.map(n => (n.id === id ? { ...n, is_read: 0 } : n)));
      setUnreadCount(prev => prev + 1);
    } catch { /* ignore */ }
  };

  const markAllRead = async () => {
    try {
      await api.put('/notifications/read-all');
      setNotifications(prev => prev.map(n => ({ ...n, is_read: 1 })));
      setUnreadCount(0);
    } catch { /* ignore */ }
  };

  return (
    <NotificationContext.Provider value={{ notifications, unreadCount, connected, fetchNotifications, markAsRead, markAsUnread, markAllRead }}>
      {children}
    </NotificationContext.Provider>
  );
}

export const useNotifications = () => useContext(NotificationContext);
