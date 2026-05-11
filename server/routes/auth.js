const router = require('express').Router()
const bcrypt = require('bcryptjs')
const crypto = require('crypto')
const { getDb } = require('../db/database')
const { createToken, requireAuth } = require('../middleware/auth')
const { upload } = require('../middleware/upload')
const { Resend } = require('resend')

// Lazy init — não quebra o boot se RESEND_API_KEY estiver ausente
let _resend = null
function getResend() {
  if (_resend) return _resend
  const key = process.env.RESEND_API_KEY
  if (!key) {
    console.warn('[Resend] RESEND_API_KEY ausente — envio de e-mails desabilitado')
    return null
  }
  _resend = new Resend(key)
  return _resend
}

async function sendResetEmail(toEmail, toName, token) {
  const link = `https://levelfit.life/?reset=${token}`
  const firstName = toName?.split(' ')[0] || 'Caçador'
  const resend = getResend()
  if (!resend) {
    console.warn(`[ResetSenha] Pulando envio (Resend nao configurado). Link: ${link}`)
    return
  }

  await resend.emails.send({
    from: 'LevelFit <noreply@levelfit.life>',
    to: toEmail,
    subject: 'Redefinicao de senha — LevelFit',
    html: `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
</head>
<body style="margin:0;padding:0;background-color:#07070f;font-family:Arial,Helvetica,sans-serif">
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#07070f">
    <tr>
      <td align="center" style="padding:32px 16px">
        <table width="480" cellpadding="0" cellspacing="0" border="0" style="max-width:480px;width:100%">

          <!-- Logo -->
          <tr>
            <td align="center" style="padding-bottom:28px">
              <div style="background-color:#7c3aed;width:56px;height:56px;border-radius:14px;display:inline-block;line-height:56px;text-align:center;font-size:26px">
                &#9889;
              </div>
              <div style="font-size:20px;font-weight:800;letter-spacing:4px;color:#a78bfa;margin-top:10px">LEVELFIT</div>
            </td>
          </tr>

          <!-- Card -->
          <tr>
            <td style="background-color:#0d0d1a;border:1px solid #2d1b69;border-radius:16px;padding:32px 28px">

              <h1 style="margin:0 0 10px;font-size:18px;font-weight:700;color:#e2e8f0">
                Ola, ${firstName}!
              </h1>
              <p style="margin:0 0 28px;font-size:14px;color:#9ca3af;line-height:1.7">
                Recebemos uma solicitacao para redefinir a senha da sua conta LevelFit.
                Clique no botao abaixo para criar uma nova senha.
              </p>

              <!-- Botao — uso de tabela para compatibilidade maxima -->
              <table width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td align="center" style="padding-bottom:28px">
                    <a href="${link}"
                       target="_blank"
                       style="background-color:#7c3aed;color:#ffffff;text-decoration:none;padding:14px 36px;border-radius:10px;font-size:15px;font-weight:700;letter-spacing:1px;display:inline-block;mso-padding-alt:0;text-align:center">
                      REDEFINIR MINHA SENHA
                    </a>
                  </td>
                </tr>
              </table>

              <!-- Link alternativo -->
              <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom:20px">
                <tr>
                  <td style="background-color:#12082a;border:1px solid #2d1b69;border-radius:8px;padding:12px 16px">
                    <p style="margin:0;font-size:11px;color:#6b7280;line-height:1.6">
                      Ou copie e cole este link no navegador:
                    </p>
                    <p style="margin:4px 0 0;font-size:11px;color:#a78bfa;word-break:break-all;line-height:1.5">
                      ${link}
                    </p>
                  </td>
                </tr>
              </table>

              <p style="margin:0;font-size:12px;color:#6b7280;line-height:1.6">
                Este link e valido por <strong style="color:#f59e0b">24 horas</strong>.<br>
                Se voce nao solicitou a redefini&ccedil;&atilde;o, ignore este e-mail.
              </p>

            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td align="center" style="padding-top:20px">
              <p style="font-size:11px;color:#374151;margin:0">LevelFit &mdash; Arise, Hunter. &middot; levelfit.life</p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
  })
}

const USER_FIELDS = 'id,email,name,partner_code,partner_id,weight_kg,height_cm,sex,birth_date,activity,goal,avatar_path,onboarding_done'

function genCode() {
  return crypto.randomBytes(3).toString('hex').toUpperCase()
}

// POST /auth/register
router.post('/register', async (req, res) => {
  try {
    let { email, name, password, weight_kg, height_cm, birth_date, sex } = req.body
    if (!email || !name || !password) return res.status(400).json({ error: 'Campos obrigatórios: email, nome, senha' })
    email = String(email).trim().toLowerCase()
    name = String(name).trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'E-mail inválido' })
    if (name.length < 2) return res.status(400).json({ error: 'Nome muito curto' })
    if (password.length < 6) return res.status(400).json({ error: 'Senha deve ter pelo menos 6 caracteres' })
    if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return res.status(400).json({ error: 'Senha deve conter letras e números' })

    const db = getDb()
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email)
    if (existing) return res.status(409).json({ error: 'E-mail já cadastrado' })

    const hash = await bcrypt.hash(password, 10)
    let code = genCode()
    // ensure uniqueness
    while (db.prepare('SELECT id FROM users WHERE partner_code = ?').get(code)) {
      code = genCode()
    }

    const result = db.prepare(`
      INSERT INTO users (email, name, password, partner_code, weight_kg, height_cm, birth_date, sex)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(email, name, hash, code, weight_kg || null, height_cm || null, birth_date || null, sex || null)

    const user = db.prepare(`SELECT ${USER_FIELDS} FROM users WHERE id = ?`).get(result.lastInsertRowid)
    const token = createToken(user.id)

    res.json({ token, user })
  } catch (e) {
    console.error(e)
    res.status(500).json({ error: 'Erro ao registrar' })
  }
})

// POST /auth/login
router.post('/login', async (req, res) => {
  try {
    let { email, password } = req.body
    if (!email || !password) return res.status(400).json({ error: 'E-mail e senha obrigatórios' })
    email = String(email).trim().toLowerCase()

    const db = getDb()
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email)
    if (!user) return res.status(401).json({ error: 'E-mail ou senha incorretos' })

    const match = await bcrypt.compare(password, user.password)
    if (!match) return res.status(401).json({ error: 'E-mail ou senha incorretos' })

    const { password: _, ...safeUser } = user
    const token = createToken(user.id)

    // Get partner info if linked
    let partner = null
    if (user.partner_id) {
      partner = db.prepare('SELECT id, name, partner_code, weight_kg FROM users WHERE id = ?').get(user.partner_id)
    }

    res.json({ token, user: { ...safeUser, partner } })
  } catch (e) {
    console.error(e)
    res.status(500).json({ error: 'Erro ao fazer login' })
  }
})

// GET /auth/me
router.get('/me', requireAuth, (req, res) => {
  const db = getDb()
  const fresh = db.prepare(`SELECT ${USER_FIELDS} FROM users WHERE id=?`).get(req.user.id)
  let partner = null
  if (fresh.partner_id) {
    partner = db.prepare('SELECT id, name, partner_code, weight_kg, avatar_path FROM users WHERE id = ?').get(fresh.partner_id)
  }
  res.json({ ...fresh, partner })
})

// POST /auth/link-partner
router.post('/link-partner', requireAuth, (req, res) => {
  const { partner_code } = req.body
  if (!partner_code) return res.status(400).json({ error: 'Código obrigatório' })

  const db = getDb()
  const me = req.user

  if (partner_code.toUpperCase() === me.partner_code) {
    return res.status(400).json({ error: 'Você não pode se vincular a si mesmo' })
  }

  const partner = db.prepare('SELECT * FROM users WHERE partner_code = ?').get(partner_code.toUpperCase())
  if (!partner) return res.status(404).json({ error: 'Código não encontrado' })

  if (me.partner_id) return res.status(409).json({ error: 'Você já está vinculado a um parceiro' })

  // Link both ways
  db.prepare('UPDATE users SET partner_id = ? WHERE id = ?').run(partner.id, me.id)
  db.prepare('UPDATE users SET partner_id = ? WHERE id = ?').run(me.id, partner.id)

  const { password: _, ...safePartner } = partner
  res.json({ message: 'Vinculado com sucesso!', partner: safePartner })
})

// PUT /auth/profile — partial update, only overwrite provided fields
router.put('/profile', requireAuth, (req, res) => {
  const { name, weight_kg, height_cm, activity, goal, sex, birth_date } = req.body
  const db = getDb()
  // COALESCE keeps existing value when new value is null/undefined
  db.prepare(`
    UPDATE users SET
      name       = COALESCE(?, name),
      weight_kg  = COALESCE(?, weight_kg),
      height_cm  = COALESCE(?, height_cm),
      activity   = COALESCE(?, activity),
      goal       = COALESCE(?, goal),
      sex        = COALESCE(?, sex),
      birth_date = COALESCE(?, birth_date)
    WHERE id = ?
  `).run(
    name       ?? null,
    weight_kg  != null ? parseFloat(weight_kg)  : null,
    height_cm  != null ? parseFloat(height_cm)  : null,
    activity   ?? null,
    goal       ?? null,
    sex        ?? null,
    birth_date ?? null,
    req.user.id
  )
  const updated = db.prepare(`SELECT ${USER_FIELDS} FROM users WHERE id=?`).get(req.user.id)
  res.json(updated)
})

// POST /auth/avatar — upload foto de perfil
router.post('/avatar', requireAuth, upload.single('avatar'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Foto obrigatória' })
  const db = getDb()
  const avatarPath = `/uploads/${req.user.id}/${req.file.filename}`
  db.prepare('UPDATE users SET avatar_path = ? WHERE id = ?').run(avatarPath, req.user.id)
  const updated = db.prepare(`SELECT ${USER_FIELDS} FROM users WHERE id=?`).get(req.user.id)
  res.json(updated)
})

// POST /auth/onboarding-done — marca onboarding como concluído
router.post('/onboarding-done', requireAuth, (req, res) => {
  const db = getDb()
  db.prepare('UPDATE users SET onboarding_done = 1 WHERE id = ?').run(req.user.id)
  res.json({ ok: true })
})

// POST /auth/forgot-password — cria token e envia e-mail de redefinição
router.post('/forgot-password', async (req, res) => {
  const { email } = req.body
  if (!email) return res.status(400).json({ error: 'E-mail obrigatório' })

  const db = getDb()
  const user = db.prepare('SELECT id, name FROM users WHERE email = ?').get(email.toLowerCase().trim())

  // Sempre retorna sucesso (não revela se e-mail existe ou não)
  if (!user) return res.json({ ok: true })

  // Gera token de 32 bytes
  const token = crypto.randomBytes(32).toString('hex')
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString() // 24h

  // Remove tokens antigos do usuário
  db.prepare('DELETE FROM password_reset_tokens WHERE user_id = ?').run(user.id)
  db.prepare('INSERT INTO password_reset_tokens (user_id, token, expires_at) VALUES (?,?,?)').run(user.id, token, expiresAt)

  // Envia e-mail em background (não bloqueia resposta)
  sendResetEmail(email.toLowerCase().trim(), user.name, token)
    .then(() => console.log(`[ResetSenha] E-mail enviado para ${user.name} (${email})`))
    .catch(err => console.error(`[ResetSenha] Erro ao enviar e-mail para ${email}:`, err.message))

  console.log(`[ResetSenha] Solicitação de ${user.name} (${email}) — token gerado`)
  res.json({ ok: true })
})

// POST /auth/reset-password — usa token para redefinir senha
router.post('/reset-password', async (req, res) => {
  const { token, password } = req.body
  if (!token || !password) return res.status(400).json({ error: 'Token e nova senha são obrigatórios' })
  if (password.length < 6) return res.status(400).json({ error: 'A senha deve ter pelo menos 6 caracteres' })
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return res.status(400).json({ error: 'Senha deve conter letras e números' })

  const db = getDb()
  const row = db.prepare('SELECT * FROM password_reset_tokens WHERE token = ? AND used = 0').get(token)

  if (!row) return res.status(400).json({ error: 'Link inválido ou já utilizado' })
  if (new Date(row.expires_at) < new Date()) return res.status(400).json({ error: 'Link expirado. Solicite um novo.' })

  const hash = await bcrypt.hash(password, 10)
  db.prepare('UPDATE users SET password = ? WHERE id = ?').run(hash, row.user_id)
  db.prepare('UPDATE password_reset_tokens SET used = 1 WHERE id = ?').run(row.id)

  const user = db.prepare(`SELECT ${USER_FIELDS} FROM users WHERE id = ?`).get(row.user_id)
  const authToken = createToken(user.id)

  console.log(`[ResetSenha] Senha redefinida para user ${row.user_id}`)
  res.json({ ok: true, token: authToken, user })
})

// GET /auth/reset-token/:userId — gera link para admin enviar ao usuário (localhost OU admin key)
router.get('/reset-token/:userId', (req, res) => {
  const ip = req.ip || req.connection.remoteAddress || ''
  const allowed = ['127.0.0.1', '::1', '::ffff:127.0.0.1']
  const byIp = allowed.some(a => ip.includes(a))
  const adminKey = process.env.ADMIN_KEY || 'levelfit-admin-9f3bK2xP7nM4'
  const byKey = (req.query.key || req.headers['x-admin-key']) === adminKey
  if (!byIp && !byKey) return res.status(403).json({ error: 'Acesso restrito' })

  const db = getDb()
  const user = db.prepare('SELECT id, name, email FROM users WHERE id = ?').get(req.params.userId)
  if (!user) return res.status(404).json({ error: 'Usuário não encontrado' })

  const token = crypto.randomBytes(32).toString('hex')
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()

  db.prepare('DELETE FROM password_reset_tokens WHERE user_id = ?').run(user.id)
  db.prepare('INSERT INTO password_reset_tokens (user_id, token, expires_at) VALUES (?,?,?)').run(user.id, token, expiresAt)

  res.json({ token, user, expires_at: expiresAt })
})

module.exports = router
