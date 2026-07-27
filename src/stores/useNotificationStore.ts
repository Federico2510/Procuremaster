import { create } from 'zustand'

type NotificationStore = {
  unreadCount: number
  setUnreadCount: (count: number) => void
  dropdownOpen: boolean
  setDropdownOpen: (open: boolean) => void
}

export const useNotificationStore = create<NotificationStore>((set) => ({
  unreadCount: 0,
  setUnreadCount: (count) => set({ unreadCount: count }),
  dropdownOpen: false,
  setDropdownOpen: (open) => set({ dropdownOpen: open }),
}))
