'use client'

import { useEffect } from 'react'

/**
 * FetchInit — patches the global `window.fetch` so that EVERY client-side
 * API request automatically includes:
 *   1. `Authorization: Bearer <token>` header (from localStorage)
 *   2. `credentials: 'include'` (so cookies are sent too)
 *
 * This ensures that API calls work even in WebView / iframe / Preview
 * environments where cookies are blocked — the token from localStorage
 * is sent as a Bearer header, which the server reads via
 * `getCurrentUser()` / `getSessionToken()`.
 *
 * This component renders nothing. It just runs the patch once on mount.
 */
export function FetchInit() {
  useEffect(() => {
    if (typeof window === 'undefined') return
    // Avoid double-patching in StrictMode / re-renders
    if ((window as unknown as { __fetchPatched?: boolean }).__fetchPatched) return
    ;(window as unknown as { __fetchPatched?: boolean }).__fetchPatched = true

    const originalFetch = window.fetch.bind(window)
    window.fetch = function patchedFetch(
      input: RequestInfo | URL,
      init?: RequestInit,
    ): Promise<Response> {
      // Read token from localStorage (set by the login page)
      let token: string | null = null
      try {
        token = localStorage.getItem('hukoomi_token')
      } catch {
        // localStorage might be blocked — fall through
      }

      // Build headers
      const headers = new Headers(init?.headers || {})
      if (token && !headers.has('Authorization')) {
        headers.set('Authorization', `Bearer ${token}`)
      }

      // Always include credentials (cookies)
      const finalInit: RequestInit = {
        ...init,
        headers,
        credentials: 'include',
      }

      return originalFetch(input, finalInit)
    }
  }, [])

  return null
}
