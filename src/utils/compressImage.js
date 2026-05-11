import imageCompression from 'browser-image-compression'

const DEFAULT_OPTS = {
  maxSizeMB: 1,            // alvo: ≤1MB
  maxWidthOrHeight: 1600,  // reduz lado maior para 1600px
  useWebWorker: true,
  initialQuality: 0.82,
}

/**
 * Comprime uma imagem antes de upload. Retorna o arquivo original se
 * não for imagem ou se a compressão falhar (failsafe).
 */
export async function compressImage(file, overrides = {}) {
  if (!file || !file.type?.startsWith('image/')) return file
  // Já está pequeno? pula compressão.
  if (file.size <= 400 * 1024) return file
  try {
    const opts = { ...DEFAULT_OPTS, ...overrides }
    const out = await imageCompression(file, opts)
    // Preserva o nome original para o backend
    return new File([out], file.name, { type: out.type || file.type })
  } catch (err) {
    console.warn('[compressImage] falha, enviando original:', err?.message)
    return file
  }
}
