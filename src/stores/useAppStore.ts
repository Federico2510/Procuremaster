import { create } from 'zustand'

type AppStore = {
  sidebarCollapsed: boolean
  setSidebarCollapsed: (collapsed: boolean) => void
  activeModal: string | null
  openModal: (modal: string) => void
  closeModal: () => void
  searchQuery: string
  setSearchQuery: (query: string) => void
}

export const useAppStore = create<AppStore>((set) => ({
  sidebarCollapsed: false,
  setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
  activeModal: null,
  openModal: (modal) => set({ activeModal: modal }),
  closeModal: () => set({ activeModal: null }),
  searchQuery: '',
  setSearchQuery: (query) => set({ searchQuery: query }),
}))
