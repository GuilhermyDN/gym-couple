import { useState, useEffect, useCallback } from 'react'
import { api } from '../api/client'

let _user = null
let _checking = !!localStorage.getItem('gym_token') // true until first me() resolves
let _networkError = false // true when token exists but server unreachable
let _listeners = []

function notify() { _listeners.forEach(fn => fn(_user, _checking, _networkError)) }

export function useAuth() {
  const [user, setUser] = useState(_user)
  const [isChecking, setIsChecking] = useState(_checking)
  const [networkError, setNetworkError] = useState(_networkError)

  useEffect(() => {
    const fn = (u, checking, netErr) => { setUser(u); setIsChecking(checking); setNetworkError(netErr) }
    _listeners.push(fn)
    return () => { _listeners = _listeners.filter(l => l !== fn) }
  }, [])

  // Listen for forced logout
  useEffect(() => {
    const handler = () => { _user = null; notify() }
    window.addEventListener('auth:logout', handler)
    return () => window.removeEventListener('auth:logout', handler)
  }, [])

  const login = useCallback(async (data) => {
    const res = await api.auth.login(data)
    if (res?.token) {
      localStorage.setItem('gym_token', res.token)
      _user = res.user
      notify()
    }
    return res
  }, [])

  const register = useCallback(async (data) => {
    const res = await api.auth.register(data)
    if (res?.token) {
      localStorage.setItem('gym_token', res.token)
      _user = res.user
      notify()
    }
    return res
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem('gym_token')
    _user = null
    notify()
  }, [])

  const refreshUser = useCallback(async () => {
    const u = await api.auth.me()
    if (u) { _user = u; notify() }
  }, [])

  const linkPartner = useCallback(async (code) => {
    const res = await api.auth.linkPartner(code)
    if (res?.partner) { await refreshUser() }
    return res
  }, [refreshUser])

  return {
    user,
    isLoggedIn: !!user,
    isChecking,
    networkError,
    hasPartner: !!user?.partner_id,
    partner: user?.partner || null,
    login,
    register,
    logout,
    refreshUser,
    linkPartner,
  }
}

// Initialize from token on load
const token = localStorage.getItem('gym_token')
if (token) {
  api.auth.me()
    .then(u => { if (u) { _user = u } })
    .catch(() => {
      // me() threw (network error or non-JSON response) — token still in localStorage
      // This means the server is unreachable, not that the token is invalid
      if (localStorage.getItem('gym_token')) _networkError = true
    })
    .finally(() => { _checking = false; notify() })
} else {
  _checking = false
}
