'use client'

import { create } from 'zustand'
import type { SafeUserDTO } from '@/lib/types'

export type CitizenView = 'home' | 'requests' | 'wallet' | 'profile' | 'service-detail' | 'office' | 'payment' | 'tracking' | 'notifications'
export type AdminView = 'dashboard' | 'requests' | 'users' | 'offices' | 'services' | 'activity'

type AppState = {
  user: SafeUserDTO | null
  loading: boolean
  citizenView: CitizenView
  adminView: AdminView
  selectedServiceCode: string | null
  selectedRequestId: string | null
  city: string
  setUser: (u: SafeUserDTO | null) => void
  setLoading: (b: boolean) => void
  setCitizenView: (v: CitizenView) => void
  setAdminView: (v: AdminView) => void
  selectService: (code: string) => void
  selectRequest: (id: string) => void
  setCity: (c: string) => void
  logout: () => void
}

export const useAppStore = create<AppState>((set) => ({
  user: null,
  loading: true,
  citizenView: 'home',
  adminView: 'dashboard',
  selectedServiceCode: null,
  selectedRequestId: null,
  city: 'المكلا',
  setUser: (u) => set({ user: u, loading: false }),
  setLoading: (b) => set({ loading: b }),
  setCitizenView: (v) => set({ citizenView: v }),
  setAdminView: (v) => set({ adminView: v }),
  selectService: (code) => set({ selectedServiceCode: code, citizenView: 'service-detail' }),
  selectRequest: (id) => set({ selectedRequestId: id, citizenView: 'tracking' }),
  setCity: (c) => set({ city: c }),
  logout: () => set({ user: null, citizenView: 'home', adminView: 'dashboard', selectedServiceCode: null, selectedRequestId: null }),
}))
