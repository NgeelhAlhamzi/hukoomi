'use client'

import { create } from 'zustand'
import type { SafeUserDTO } from '@/lib/types'

export type CitizenView = 'home' | 'requests' | 'assistant' | 'wallet' | 'profile' | 'service-detail' | 'office' | 'payment' | 'tracking' | 'notifications' | 'about' | 'service-form' | 'complaints'
export type AdminView = 'dashboard' | 'requests' | 'users' | 'offices' | 'services' | 'activity' | 'settings' | 'about' | 'complaints' | 'votes' | 'waitlist' | 'guests'

type AppState = {
  user: SafeUserDTO | null
  isGuest: boolean
  loading: boolean
  pendingApproval: boolean
  rejected: boolean
  theme: 'light' | 'dark'
  citizenView: CitizenView
  adminView: AdminView
  selectedServiceCode: string | null
  selectedRequestId: string | null
  city: string
  authRequiredReason: string | null
  splashDone: boolean
  setUser: (u: SafeUserDTO | null) => void
  setGuest: (g: boolean) => void
  setLoading: (b: boolean) => void
  setPendingApproval: (b: boolean) => void
  setRejected: (b: boolean) => void
  setCitizenView: (v: CitizenView) => void
  setAdminView: (v: AdminView) => void
  selectService: (code: string) => void
  selectRequest: (id: string) => void
  setCity: (c: string) => void
  requireAuth: (reason?: string) => void
  clearAuthRequirement: () => void
  setSplashDone: (b: boolean) => void
  setTheme: (t: 'light' | 'dark') => void
  toggleTheme: () => void
  logout: () => void
}

export const useAppStore = create<AppState>((set, get) => ({
  user: null,
  isGuest: true,
  loading: true,
  pendingApproval: false,
  rejected: false,
  theme: 'light',
  citizenView: 'home',
  adminView: 'dashboard',
  selectedServiceCode: null,
  selectedRequestId: null,
  city: 'المكلا',
  authRequiredReason: null,
  splashDone: false,
  setUser: (u) => set({ user: u, loading: false, isGuest: false, authRequiredReason: null, theme: u?.theme === 'dark' ? 'dark' : 'light' }),
  setGuest: (g) => set({ isGuest: g }),
  setLoading: (b) => set({ loading: b }),
  setPendingApproval: (b) => set({ pendingApproval: b, loading: false }),
  setRejected: (b) => set({ rejected: b, loading: false }),
  setCitizenView: (v) => set({ citizenView: v }),
  setAdminView: (v) => set({ adminView: v }),
  selectService: (code) => set({ selectedServiceCode: code, citizenView: 'service-detail' }),
  selectRequest: (id) => set({ selectedRequestId: id, citizenView: 'tracking' }),
  setCity: (c) => set({ city: c }),
  requireAuth: (reason) => set({ authRequiredReason: reason || 'سجل دخول عشان تكمل طلبك' }),
  clearAuthRequirement: () => set({ authRequiredReason: null }),
  setSplashDone: (b) => set({ splashDone: b }),
  setTheme: (t) => set({ theme: t }),
  toggleTheme: () => set({ theme: get().theme === 'dark' ? 'light' : 'dark' }),
  logout: () => set({ user: null, isGuest: true, citizenView: 'home', adminView: 'dashboard', selectedServiceCode: null, selectedRequestId: null, authRequiredReason: null, pendingApproval: false, rejected: false, theme: 'light' }),
}))
