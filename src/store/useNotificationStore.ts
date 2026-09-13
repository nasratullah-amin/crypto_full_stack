import { create } from 'zustand';
import { NotificationRecord } from '../types/index.ts';
import { api } from '../api/client.ts';

interface NotificationState {
  notifications: NotificationRecord[];
  unreadCount: number;
  open: boolean;
  setOpen: (open: boolean) => void;
  fetchNotifications: () => Promise<void>;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
}

export const useNotificationStore = create<NotificationState>((set, get) => ({
  notifications: [],
  unreadCount: 0,
  open: false,
  setOpen: (open) => set({ open }),

  fetchNotifications: async () => {
    try {
      const res = await api.get('/notifications');
      set({
        notifications: res.data?.data?.notifications || [],
        unreadCount: res.data?.data?.unreadCount || 0,
      });
    } catch {
      // ignore
    }
  },

  markAsRead: async (id: string) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      const updated = get().notifications.map((n) => (n.id === id ? { ...n, isRead: true } : n));
      set({
        notifications: updated,
        unreadCount: Math.max(0, get().unreadCount - 1),
      });
    } catch (err) {
      console.error(err);
    }
  },

  markAllAsRead: async () => {
    try {
      await api.patch('/notifications/read-all');
      const updated = get().notifications.map((n) => ({ ...n, isRead: true }));
      set({ notifications: updated, unreadCount: 0 });
    } catch (err) {
      console.error(err);
    }
  },
}));
