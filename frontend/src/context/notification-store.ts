import { create } from 'zustand';

interface NotificationState {
  unread: number;
  setUnread: (unread: number) => void;
}

/** Shared by the bell and the page that marks notifications as read. */
export const useNotificationStore = create<NotificationState>()((set) => ({
  unread: 0,
  setUnread: (unread) => set({ unread }),
}));
