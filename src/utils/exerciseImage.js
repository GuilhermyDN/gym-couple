import { API_ORIGIN } from '../api/client'

const cache = {}

export async function fetchExerciseImage(name) {
  if (cache[name] !== undefined) return cache[name]
  try {
    const res = await fetch(`${API_ORIGIN}/api/anamnese/exercise-image?name=${encodeURIComponent(name)}`)
    const data = await res.json()
    cache[name] = data?.urls?.length ? data.urls : (data?.url ? [data.url] : null)
    return cache[name]
  } catch {
    cache[name] = null
    return null
  }
}
