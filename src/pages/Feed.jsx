import { useState, useEffect, useRef } from 'react'
import { Heart, Camera, Dumbbell, TrendingUp, Plus, Trash2, Link2, Users, X, Send, MessageCircle } from 'lucide-react'
import { api } from '../api/client'
import { useAuth } from '../hooks/useAuth'
import { toast } from '../components/Toast'

const EMOJIS = ['❤️', '💪', '🔥', '😮', '👏']

const POST_TYPES = {
  workout_complete: { icon: Dumbbell,   label: 'Treino',    color: '#a78bfa' },
  meal_photo:       { icon: Heart,      label: 'Refeição',  color: '#34d399' },
  progress_photo:   { icon: TrendingUp, label: 'Progresso', color: '#60a5fa' },
  check_in:         { icon: Heart,      label: 'Check-in',  color: '#f472b6' },
}

function timeAgo(dateStr) {
  const diff = Date.now() - new Date(dateStr).getTime()
  const m = Math.floor(diff / 60000)
  if (m < 1) return 'agora'
  if (m < 60) return `${m}min atrás`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h atrás`
  return `${Math.floor(h / 24)}d atrás`
}

// ─── Lightbox ────────────────────────────────────────────────────────────────
function Lightbox({ src, onClose }) {
  useEffect(() => {
    const onKey = e => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ background: 'rgba(0,0,0,0.97)' }}
      onClick={onClose}
    >
      <button
        onClick={onClose}
        className="absolute top-4 right-4 z-10 p-2 rounded-full"
        style={{ background: 'rgba(255,255,255,0.12)' }}
      >
        <X size={22} style={{ color: '#fff' }} />
      </button>
      <img
        src={src}
        alt="Foto"
        style={{ maxWidth: '100vw', maxHeight: '100dvh', objectFit: 'contain', display: 'block' }}
        onClick={e => e.stopPropagation()}
      />
    </div>
  )
}

// ─── FeedCard ─────────────────────────────────────────────────────────────────
function FeedCard({ post: initialPost, isOwn, onDelete, onOpenPhoto }) {
  const [post, setPost] = useState(initialPost)
  const [showComments, setShowComments] = useState(false)
  const [comments, setComments] = useState([])
  const [loadingComments, setLoadingComments] = useState(false)
  const [commentText, setCommentText] = useState('')
  const [sendingComment, setSendingComment] = useState(false)

  const type = POST_TYPES[post.type] || POST_TYPES.check_in
  const Icon = type.icon

  const toggleReaction = async (emoji) => {
    const wasActive = post.my_reaction === emoji
    // Optimistic update
    const newReactions = { ...post.reactions }
    if (post.my_reaction && post.my_reaction !== emoji) {
      newReactions[post.my_reaction] = (newReactions[post.my_reaction] || 1) - 1
      if (newReactions[post.my_reaction] <= 0) delete newReactions[post.my_reaction]
    }
    if (wasActive) {
      newReactions[emoji] = (newReactions[emoji] || 1) - 1
      if (newReactions[emoji] <= 0) delete newReactions[emoji]
      setPost(p => ({ ...p, reactions: newReactions, my_reaction: null }))
    } else {
      newReactions[emoji] = (newReactions[emoji] || 0) + 1
      setPost(p => ({ ...p, reactions: newReactions, my_reaction: emoji }))
    }
    // Sync with server
    try {
      const result = await api.feed.react(post.id, emoji)
      setPost(p => ({ ...p, reactions: result.reactions, my_reaction: result.my_reaction }))
    } catch (err) {
      // Rollback optimistic update on failure
      setPost(p => ({ ...p, reactions: post.reactions, my_reaction: post.my_reaction }))
      toast(err.message || 'Erro ao reagir', 'error')
    }
  }

  const toggleComments = async () => {
    if (!showComments && comments.length === 0) {
      setLoadingComments(true)
      try {
        const data = await api.feed.comments(post.id)
        setComments(data || [])
      } catch (err) {
        toast(err.message || 'Erro ao carregar comentários', 'error')
      }
      setLoadingComments(false)
    }
    setShowComments(v => !v)
  }

  const sendComment = async () => {
    if (!commentText.trim() || sendingComment) return
    setSendingComment(true)
    try {
      const c = await api.feed.comment(post.id, commentText.trim())
      if (c) {
        setComments(p => [...p, c])
        setCommentText('')
        setPost(p => ({ ...p, comment_count: (p.comment_count || 0) + 1 }))
      }
    } catch (err) {
      toast(err.message || 'Erro ao enviar comentário', 'error')
    } finally { setSendingComment(false) }
  }

  return (
    <div
      className="rounded-2xl overflow-hidden fade-in-up"
      style={{
        background: 'linear-gradient(135deg, rgba(15,15,32,0.98), rgba(13,13,31,0.99))',
        border: `1px solid ${isOwn ? 'rgba(124,58,237,0.22)' : 'rgba(236,72,153,0.22)'}`,
      }}
    >
      {/* Header */}
      <div className="flex items-center gap-3 p-3 pb-2">
        <div
          className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 font-bold text-sm"
          style={{ background: `${type.color}22`, border: `2px solid ${type.color}44`, color: type.color }}
        >
          {post.author_name?.charAt(0)?.toUpperCase() || '?'}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold" style={{ color: isOwn ? '#a78bfa' : '#f9a8d4' }}>
            {post.author_name}
          </p>
          <div className="flex items-center gap-1.5">
            <Icon size={10} style={{ color: type.color }} />
            <p className="text-xs" style={{ color: '#4b5563' }}>{type.label}</p>
            <p className="text-xs" style={{ color: '#374151' }}>· {timeAgo(post.created_at)}</p>
          </div>
        </div>
        {isOwn && (
          <button onClick={() => onDelete(post.id)} className="p-1.5">
            <Trash2 size={14} style={{ color: '#374151' }} />
          </button>
        )}
      </div>

      {/* Caption (sem foto) */}
      {post.caption && !post.photo_path && (
        <div className="px-3 pb-2">
          <p className="text-sm leading-relaxed" style={{ color: '#e2e8f0' }}>{post.caption}</p>
        </div>
      )}

      {/* Foto — tamanho natural, clique para lightbox */}
      {post.photo_path && (
        <button
          className="w-full block p-0 border-0"
          style={{ background: 'none', cursor: 'zoom-in' }}
          onClick={() => onOpenPhoto(post.photo_path)}
        >
          <img
            src={post.photo_path}
            alt="Post"
            style={{ width: '100%', height: 'auto', display: 'block' }}
          />
        </button>
      )}

      {/* Caption (com foto) */}
      {post.caption && post.photo_path && (
        <div className="px-3 pt-2">
          <p className="text-sm leading-relaxed" style={{ color: '#e2e8f0' }}>{post.caption}</p>
        </div>
      )}

      {/* Reactions + comment toggle */}
      <div className="px-3 pt-2 pb-2 flex items-center gap-1.5 flex-wrap">
        {EMOJIS.map(emoji => {
          const count = post.reactions?.[emoji] || 0
          const isActive = post.my_reaction === emoji
          return (
            <button
              key={emoji}
              onClick={() => toggleReaction(emoji)}
              className="flex items-center gap-1 px-2 py-1 rounded-full text-xs transition-all active:scale-90"
              style={{
                background: isActive ? 'rgba(124,58,237,0.22)' : 'rgba(255,255,255,0.04)',
                border: `1px solid ${isActive ? 'rgba(124,58,237,0.5)' : 'rgba(255,255,255,0.08)'}`,
              }}
            >
              <span style={{ fontSize: 15, lineHeight: 1 }}>{emoji}</span>
              {count > 0 && (
                <span style={{ color: isActive ? '#a78bfa' : '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>
                  {count}
                </span>
              )}
            </button>
          )
        })}

        {/* Comments button */}
        <button
          onClick={toggleComments}
          className="flex items-center gap-1 px-2 py-1 rounded-full text-xs ml-auto transition-all"
          style={{
            background: showComments ? 'rgba(59,130,246,0.15)' : 'rgba(255,255,255,0.04)',
            border: `1px solid ${showComments ? 'rgba(59,130,246,0.35)' : 'rgba(255,255,255,0.08)'}`,
            color: showComments ? '#60a5fa' : '#6b7280',
          }}
        >
          <MessageCircle size={12} />
          <span style={{ fontFamily: 'Rajdhani, sans-serif' }}>{post.comment_count || 0}</span>
        </button>
      </div>

      {/* Comments section */}
      {showComments && (
        <div
          className="flex flex-col gap-2 px-3 pb-3"
          style={{ borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: 10 }}
        >
          {loadingComments ? (
            <div className="flex justify-center py-2">
              <div className="w-4 h-4 rounded-full border-2 animate-spin"
                style={{ borderColor: '#7c3aed', borderTopColor: 'transparent' }} />
            </div>
          ) : (
            <>
              {comments.length === 0 && (
                <p className="text-xs text-center py-1" style={{ color: '#374151' }}>
                  Nenhum comentário ainda — seja o primeiro
                </p>
              )}
              {comments.map(c => (
                <div key={c.id} className="flex gap-2 items-start">
                  <div
                    className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-bold"
                    style={{ background: 'rgba(124,58,237,0.15)', color: '#a78bfa' }}
                  >
                    {c.author_name?.charAt(0)?.toUpperCase()}
                  </div>
                  <div className="flex-1 rounded-xl px-2.5 py-1.5" style={{ background: 'rgba(255,255,255,0.04)' }}>
                    <p className="text-xs font-semibold mb-0.5" style={{ color: '#a78bfa', fontFamily: 'Rajdhani, sans-serif' }}>
                      {c.author_name}
                    </p>
                    <p className="text-xs leading-relaxed" style={{ color: '#d1d5db' }}>{c.content}</p>
                  </div>
                </div>
              ))}
            </>
          )}

          {/* Input comentário */}
          <div className="flex gap-2 mt-1">
            <input
              type="text"
              placeholder="Comentar..."
              value={commentText}
              onChange={e => setCommentText(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && sendComment()}
              style={{ flex: 1, padding: '7px 10px', fontSize: 13 }}
            />
            <button
              onClick={sendComment}
              disabled={sendingComment || !commentText.trim()}
              className="p-2 rounded-xl flex items-center justify-center"
              style={{
                background: 'linear-gradient(135deg, #7c3aed, #3b82f6)',
                opacity: !commentText.trim() ? 0.35 : 1,
              }}
            >
              <Send size={14} style={{ color: '#fff' }} />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Main Feed ────────────────────────────────────────────────────────────────
export default function Feed({ onNavigate }) {
  const { user, hasPartner, partner } = useAuth()
  const [posts, setPosts] = useState([])
  const [loading, setLoading] = useState(true)
  const [posting, setPosting] = useState(false)
  const [newPost, setNewPost] = useState({ caption: '', type: 'check_in' })
  const [file, setFile] = useState(null)
  const [previewUrl, setPreviewUrl] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [lightbox, setLightbox] = useState(null)

  useEffect(() => { if (hasPartner) loadFeed() }, [hasPartner])

  // Limpar preview URL ao desmontar
  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl) }, [previewUrl])

  // ── Guard ─────────────────────────────────────────────────────────────────
  if (!hasPartner) return (
    <div className="flex flex-col items-center justify-center text-center gap-6 fade-in-up" style={{ minHeight: '70vh' }}>
      <div className="w-16 h-16 rounded-2xl flex items-center justify-center"
        style={{ background: 'rgba(236,72,153,0.1)', border: '1px solid rgba(236,72,153,0.25)' }}>
        <Users size={28} style={{ color: '#f472b6' }} />
      </div>
      <div>
        <h2 className="text-base font-bold mb-2" style={{ fontFamily: 'Orbitron, sans-serif', color: '#f472b6' }}>
          FEED BLOQUEADO
        </h2>
        <p className="text-sm leading-relaxed" style={{ color: '#6b7280', maxWidth: 260 }}>
          O feed é compartilhado entre você e seu parceiro.{' '}
          <span style={{ color: '#94a3b8' }}>Vincule alguém para desbloquear.</span>
        </p>
      </div>
      <button onClick={() => onNavigate?.('home')}
        className="flex items-center gap-2 px-5 py-3 rounded-xl font-bold text-sm"
        style={{ background: 'linear-gradient(135deg,#ec4899,#a855f7)', color: '#fff', fontFamily: 'Rajdhani, sans-serif', letterSpacing: '0.08em', boxShadow: '0 0 20px rgba(236,72,153,0.3)' }}>
        <Link2 size={15} /> VINCULAR PARCEIRO
      </button>
    </div>
  )

  const loadFeed = async () => {
    setLoading(true)
    try {
      const data = await api.feed.list()
      setPosts(data || [])
    } catch (err) {
      toast(err.message || 'Erro ao carregar feed', 'error')
    }
    setLoading(false)
  }

  const pickFile = (f) => {
    if (!f) return
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setFile(f)
    setPreviewUrl(URL.createObjectURL(f))
  }

  const submitPost = async () => {
    if (!newPost.caption && !file) return
    setSubmitting(true)
    try {
      const post = await api.feed.post(newPost, file)
      if (post) setPosts(p => [post, ...p])
      setNewPost({ caption: '', type: 'check_in' })
      setFile(null)
      setPreviewUrl(null)
      setPosting(false)
    } catch (e) { toast(e.message || 'Erro ao publicar post', 'error') } finally { setSubmitting(false) }
  }

  const deletePost = async (id) => {
    if (!window.confirm('Tem certeza?')) return
    try {
      await api.feed.delete(id)
      setPosts(p => p.filter(post => post.id !== id))
    } catch (err) {
      toast(err.message || 'Erro ao excluir post', 'error')
    }
  }

  return (
    <>
      {/* Lightbox */}
      {lightbox && <Lightbox src={lightbox} onClose={() => setLightbox(null)} />}

      <div className="flex flex-col gap-4 fade-in-up">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-widest" style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>
              {hasPartner ? `VOCÊ & ${partner?.name?.split(' ')[0]?.toUpperCase()}` : 'SEUS POSTS'}
            </p>
            <h2 className="text-xl font-bold" style={{ fontFamily: 'Orbitron, sans-serif', color: '#f472b6', textShadow: '0 0 20px rgba(244,114,182,0.5)' }}>
              FEED
            </h2>
          </div>
          <button onClick={() => setPosting(p => !p)}
            className="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold"
            style={{ background: 'linear-gradient(135deg, rgba(236,72,153,0.6), rgba(124,58,237,0.6))', color: '#fff', boxShadow: '0 0 15px rgba(236,72,153,0.2)' }}>
            <Plus size={14} />
            Postar
          </button>
        </div>

        {/* Novo post */}
        {posting && (
          <div className="rounded-2xl p-4 flex flex-col gap-3 fade-in-up"
            style={{ background: 'rgba(236,72,153,0.05)', border: '1px solid rgba(236,72,153,0.2)' }}>
            <p className="text-xs uppercase tracking-widest" style={{ color: '#9d4070', fontFamily: 'Rajdhani, sans-serif' }}>NOVO POST</p>

            {/* Tipo */}
            <div className="flex gap-1.5 flex-wrap">
              {Object.entries(POST_TYPES).map(([k, v]) => (
                <button key={k} onClick={() => setNewPost(p => ({ ...p, type: k }))}
                  className="px-2 py-1 rounded-lg text-xs font-semibold"
                  style={{
                    background: newPost.type === k ? `${v.color}20` : 'rgba(255,255,255,0.03)',
                    border: `1px solid ${newPost.type === k ? `${v.color}40` : 'rgba(255,255,255,0.06)'}`,
                    color: newPost.type === k ? v.color : '#6b7280',
                  }}>
                  {v.label}
                </button>
              ))}
            </div>

            <textarea rows={3} placeholder="O que você quer compartilhar?" value={newPost.caption}
              onChange={e => setNewPost(p => ({ ...p, caption: e.target.value }))}
              style={{ resize: 'none' }} />

            {/* Preview foto */}
            {previewUrl ? (
              <div className="relative rounded-xl overflow-hidden">
                <img src={previewUrl} alt="preview" style={{ width: '100%', height: 'auto', display: 'block' }} />
                <button
                  onClick={() => { setFile(null); setPreviewUrl(null) }}
                  className="absolute top-2 right-2 p-1.5 rounded-full"
                  style={{ background: 'rgba(0,0,0,0.6)' }}
                >
                  <X size={14} style={{ color: '#fff' }} />
                </button>
              </div>
            ) : (
              <label className="flex items-center gap-2 text-sm cursor-pointer py-2 px-3 rounded-xl"
                style={{ background: 'rgba(255,255,255,0.03)', border: '1px dashed rgba(255,255,255,0.1)', color: '#6b7280' }}>
                <Camera size={16} />
                <span>Adicionar foto</span>
                <input type="file" accept="image/*" className="hidden"
                  onChange={e => pickFile(e.target.files?.[0])} />
              </label>
            )}

            <div className="flex gap-2">
              <button onClick={submitPost} disabled={submitting || (!newPost.caption && !file)}
                className="flex-1 py-2.5 rounded-xl text-sm font-bold"
                style={{ background: 'linear-gradient(135deg, #ec4899, #7c3aed)', color: '#fff', opacity: submitting ? 0.7 : 1 }}>
                {submitting ? 'Postando...' : 'Publicar'}
              </button>
              <button onClick={() => { setPosting(false); setFile(null); setPreviewUrl(null) }}
                className="flex-1 py-2.5 rounded-xl text-sm"
                style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', color: '#9ca3af' }}>
                Cancelar
              </button>
            </div>
          </div>
        )}

        {/* Posts */}
        {loading ? (
          <div className="flex justify-center py-12">
            <div className="w-8 h-8 rounded-full border-2 animate-spin" style={{ borderColor: '#ec4899', borderTopColor: 'transparent' }} />
          </div>
        ) : posts.length === 0 ? (
          <div className="text-center py-12" style={{ color: '#4b5563' }}>
            <Heart size={48} className="mx-auto mb-3 opacity-20" />
            <p className="text-sm">Nenhum post ainda</p>
            {!hasPartner && <p className="text-xs mt-1">Vincule alguém para ver os posts de vocês dois</p>}
          </div>
        ) : (
          posts.map(post => (
            <FeedCard
              key={post.id}
              post={post}
              isOwn={post.user_id === user?.id}
              onDelete={deletePost}
              onOpenPhoto={setLightbox}
            />
          ))
        )}
      </div>
    </>
  )
}
