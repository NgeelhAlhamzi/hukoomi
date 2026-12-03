'use client'

import { create } from 'zustand'
import type { SafeUserDTO } from '@/lib/types'

export type CitizenView = 'home' | 'requests' | 'assistant' | 'wallet' | 'profile' | 'service-detail' | 'office' | 'offices' | 'payment' | 'tracking' | 'notifications' | 'about' | 'service-form' | 'passport-form' | 'idcard-form' | 'license-form' | 'complaints' | 'inquiry' | 'traffic-fines' | 'business-form' | 'tax-form' | 'complaint-form'
export type AdminView = 'dashboard' | 'requests' | 'users' | 'offices' | 'services' | 'activity' | 'settings' | 'about' | 'complaints' | 'votes' | 'waitlist' | 'guests' | 'requirements' | 'traffic-fines-admin' | 'business-admin' | 'tax-admin' | 'complaints-admin'

type AppState = {
  user: SafeUserDTO | null
  isGuest: boolean
  loading: boolean
  pendingApproval: boolean
  rejected: boolean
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
  logout: () => void
}

export const useAppStore = create<AppState>((set) => ({
  user: null,
  isGuest: true,
  loading: true,
  pendingApproval: false,
  rejected: false,
  citizenView: 'home',
  adminView: 'dashboard',
  selectedServiceCode: null,
  selectedRequestId: null,
  city: 'المكلا',
  authRequiredReason: null,
  splashDone: false,
  setUser: (u) => set({ user: u, loading: false, isGuest: false, authRequiredReason: null }),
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
  logout: () => set({ user: null, isGuest: true, citizenView: 'home', adminView: 'dashboard', selectedServiceCode: null, selectedRequestId: null, authRequiredReason: null, pendingApproval: false, rejected: false }),
}))
