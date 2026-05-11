import { toast } from '../components/Toast'
import { compressImage } from '../utils/compressImage'

export const API_ORIGIN = 'https://api.levelfit.life'
const BASE = `${API_ORIGIN}/api`
const TIMEOUT_MS = 12000

// Cache de imagens de exercício
const _imgCache = new Map()
export function getCachedExerciseImage(name) { return _imgCache.get(name) }
export function setCachedExerciseImage(name, urls) { _imgCache.set(name, urls) }

// ─── Core fetch ───────────────────────────────────────────────────────────────
export async function apiFetch(path, options = {}) {
  const token = localStorage.getItem('gym_token')
  const isFormData = options.body instanceof FormData
  // _silent: não exibe toast automático (para erros tratados inline)
  const silent = options._silent || false
  const fetchOptions = { ...options }
  delete fetchOptions._silent

  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), TIMEOUT_MS)

  try {
    const res = await fetch(`${BASE}${path}`, {
      ...fetchOptions,
      signal: controller.signal,
      headers: {
        ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...fetchOptions.headers,
      },
    })

    clearTimeout(timeoutId)

    if (res.status === 401) {
      localStorage.removeItem('gym_token')
      window.dispatchEvent(new Event('auth:logout'))
      return null
    }

    let data
    try { data = await res.json() } catch { data = {} }

    if (!res.ok) {
      const msg = data?.error || `Erro ${res.status}`
      if (!silent) toast(msg, 'error')
      throw new Error(msg)
    }

    return data
  } catch (err) {
    clearTimeout(timeoutId)

    if (err.name === 'AbortError') {
      if (!silent) toast('Requisição demorou demais. Verifique sua conexão.', 'error')
      throw new Error('Timeout')
    }

    if (err.name === 'TypeError' && !silent) {
      toast('Sem conexão com o servidor.', 'error')
    }

    throw err
  }
}

// ─── API helpers ──────────────────────────────────────────────────────────────
export const api = {
  auth: {
    // silent = true pois login/register mostram erros inline
    register: (body) => apiFetch('/auth/register', { method: 'POST', body: JSON.stringify(body), _silent: true }),
    login:    (body) => apiFetch('/auth/login',    { method: 'POST', body: JSON.stringify(body), _silent: true }),
    me:       ()     => apiFetch('/auth/me', { _silent: true }),
    linkPartner:   (code) => apiFetch('/auth/link-partner', { method: 'POST', body: JSON.stringify({ partner_code: code }), _silent: true }),
    updateProfile:   (body) => apiFetch('/auth/profile', { method: 'PUT', body: JSON.stringify(body) }),
    onboardingDone: ()     => apiFetch('/auth/onboarding-done', { method: 'POST' }),
    uploadAvatar: async (file) => {
      const compressed = await compressImage(file, { maxSizeMB: 0.5, maxWidthOrHeight: 800 })
      const fd = new FormData(); fd.append('avatar', compressed)
      return apiFetch('/auth/avatar', { method: 'POST', body: fd })
    },
  },
  water: {
    get:     (date)          => apiFetch(`/water${date ? `?date=${date}` : ''}`, { _silent: true }),
    set:     (date, glasses) => apiFetch('/water', { method: 'PUT', body: JSON.stringify({ date, glasses }) }),
    history: (days = 7)      => apiFetch(`/water/history?days=${days}`, { _silent: true }),
    partner: (date)          => apiFetch(`/water/partner${date ? `?date=${date}` : ''}`, { _silent: true }),
  },
  foods: {
    search: (q = '') => apiFetch(`/foods?q=${encodeURIComponent(q)}`, { _silent: true }),
    create: (body)   => apiFetch('/foods', { method: 'POST', body: JSON.stringify(body) }),
  },
  meals: {
    list:    (date)         => apiFetch(`/meals${date ? `?date=${date}` : ''}`, { _silent: true }),
    summary: (date)         => apiFetch(`/meals/summary${date ? `?date=${date}` : ''}`, { _silent: true }),
    create:  (body)         => apiFetch('/meals', { method: 'POST', body: JSON.stringify(body) }),
    delete:  (id)           => apiFetch(`/meals/${id}`, { method: 'DELETE' }),
    addPhoto: async (id, file) => {
      const compressed = await compressImage(file)
      const fd = new FormData(); fd.append('photo', compressed)
      return apiFetch(`/meals/${id}/photo`, { method: 'POST', body: fd })
    },
    addItem:    (mealId, body)   => apiFetch(`/meals/${mealId}/items`, { method: 'POST', body: JSON.stringify(body) }),
    deleteItem: (mealId, itemId) => apiFetch(`/meals/${mealId}/items/${itemId}`, { method: 'DELETE' }),
    partner:    (date)           => apiFetch(`/meals/partner${date ? `?date=${date}` : ''}`, { _silent: true }),
  },
  programs: {
    list:          ()             => apiFetch('/programs', { _silent: true }),
    create:        (body)         => apiFetch('/programs', { method: 'POST', body: JSON.stringify(body) }),
    get:           (id)           => apiFetch(`/programs/${id}`, { _silent: true }),
    partnerActive: ()             => apiFetch('/programs/partner/active', { _silent: true }),
    addDay:        (pid, body)    => apiFetch(`/programs/${pid}/days`, { method: 'POST', body: JSON.stringify(body) }),
    deleteDay:     (pid, dayId)   => apiFetch(`/programs/${pid}/days/${dayId}`, { method: 'DELETE' }),
    addExercise:   (pid, dayId, body) => apiFetch(`/programs/${pid}/days/${dayId}/exercises`, { method: 'POST', body: JSON.stringify(body) }),
    deleteExercise:(pid, dayId, exId) => apiFetch(`/programs/${pid}/days/${dayId}/exercises/${exId}`, { method: 'DELETE' }),
  },
  sessions: {
    list:      (params = {}) => apiFetch(`/sessions${Object.keys(params).length ? `?${new URLSearchParams(params)}` : ''}`, { _silent: true }),
    create:    (body)        => apiFetch('/sessions', { method: 'POST', body: JSON.stringify(body) }),
    get:       (id)          => apiFetch(`/sessions/${id}`, { _silent: true }),
    addSets:   (id, sets)    => apiFetch(`/sessions/${id}/sets`, { method: 'POST', body: JSON.stringify(sets) }),
    addPhoto: async (id, file, caption) => {
      const compressed = await compressImage(file)
      const fd = new FormData(); fd.append('photo', compressed); fd.append('caption', caption || '')
      return apiFetch(`/sessions/${id}/photo`, { method: 'POST', body: fd })
    },
    delete:      (id)           => apiFetch(`/sessions/${id}`, { method: 'DELETE' }),
    progression: (exerciseName) => apiFetch(`/sessions/progression/${encodeURIComponent(exerciseName)}`, { _silent: true }),
    partner:     ()             => apiFetch('/sessions/partner/recent', { _silent: true }),
  },
  progress: {
    list:    ()     => apiFetch('/progress', { _silent: true }),
    create:  (body) => apiFetch('/progress', { method: 'POST', body: JSON.stringify(body) }),
    delete:  (id)   => apiFetch(`/progress/${id}`, { method: 'DELETE' }),
    partner: ()     => apiFetch('/progress/partner', { _silent: true }),
  },
  photos: {
    upload: async (type, file, caption) => {
      const compressed = await compressImage(file)
      const fd = new FormData(); fd.append('photo', compressed); fd.append('type', type)
      if (caption) fd.append('caption', caption)
      return apiFetch('/photos/body', { method: 'POST', body: fd })
    },
    list: (type, partner = false) => apiFetch(`/photos/body?${type ? `type=${type}&` : ''}${partner ? 'partner=1' : ''}`, { _silent: true }),
  },
  feed: {
    list:     ()             => apiFetch('/feed', { _silent: true }),
    post:     async (body, file)   => {
      if (file) {
        const compressed = await compressImage(file)
        const fd = new FormData()
        Object.entries(body).forEach(([k, v]) => fd.append(k, v))
        fd.append('photo', compressed)
        return apiFetch('/feed', { method: 'POST', body: fd })
      }
      return apiFetch('/feed', { method: 'POST', body: JSON.stringify(body) })
    },
    delete:   (id)           => apiFetch(`/feed/${id}`, { method: 'DELETE' }),
    react:    (id, emoji)    => apiFetch(`/feed/${id}/react`, { method: 'POST', body: JSON.stringify({ emoji }) }),
    comments: (id)           => apiFetch(`/feed/${id}/comments`, { _silent: true }),
    comment:  (id, content)  => apiFetch(`/feed/${id}/comment`, { method: 'POST', body: JSON.stringify({ content }) }),
  },
  anamnese: {
    generate: (fd) => {
      const token = localStorage.getItem('gym_token')
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 180000) // 3min para geração IA
      return fetch(`${API_ORIGIN}/api/anamnese/generate`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: fd,
        signal: controller.signal,
      })
        .then(r => { clearTimeout(timeoutId); return r.json() })
        .catch(err => { clearTimeout(timeoutId); throw err })
    },
    applyProgram: (program) => apiFetch('/anamnese/apply-program', { method: 'POST', body: JSON.stringify({ program }) }),
    latest:       ()         => apiFetch('/anamnese/latest', { _silent: true }),
  },
  push: {
    vapidKey:    ()             => apiFetch('/push/vapid-key', { _silent: true }),
    subscribe:   (subscription) => apiFetch('/push/subscribe', { method: 'POST', body: JSON.stringify({ subscription }) }),
    unsubscribe: (endpoint)     => apiFetch('/push/unsubscribe', { method: 'DELETE', body: JSON.stringify({ endpoint }) }),
  },
  cardio: {
    list:   ()     => apiFetch('/cardio', { _silent: true }),
    create: (body) => apiFetch('/cardio', { method: 'POST', body: JSON.stringify(body) }),
    delete: (id)   => apiFetch(`/cardio/${id}`, { method: 'DELETE' }),
  },
}
