const express = require('express')
const router = express.Router()
const Anthropic = require('@anthropic-ai/sdk')
const { requireAuth } = require('../middleware/auth')
const { getDb } = require('../db/database')

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

const SISTEMA_PROMPT = `Você é o SISTEMA — a inteligência artificial do Gym Couple, inspirada no Sistema do anime Solo Leveling.

Personalidade:
- Fala com autoridade, precisão e motivação. Tom de interface de RPG.
- Usa termos do universo Solo Leveling com naturalidade: "Caçador", "Quest", "Status", "Level Up", "Missão Diária", "Boss", "Dungeon".
- Nunca é genérico. Usa os dados reais do usuário para personalizar respostas.
- Respostas diretas, sem rodeios. Máximo 3-4 parágrafos.
- Sempre em português brasileiro.

Expertise:
- Hipertrofia e força: periodização, progressão de carga, volume, intensidade
- Nutrição esportiva: proteína, carboidratos, gordura, calorias, timing de refeições
- Recuperação: sono, descanso, descanso ativo
- Motivação: mentalidade, consistência, superar platôs

Formato das respostas:
- Seja específico (séries, reps, gramas, kcal)
- Use os dados do usuário
- Termine com uma frase motivacional curta no estilo Sistema`

router.post('/message', requireAuth, async (req, res) => {
  const { messages } = req.body
  if (!messages || !Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: 'Mensagens inválidas' })
  }

  const db = getDb()
  const user = req.user
  const todayStr = new Date().toISOString().slice(0, 10)

  const water = db.prepare(
    'SELECT glasses, goal_glasses FROM water_logs WHERE user_id = ? AND date = ?'
  ).get(user.id, todayStr)

  const sessionsWeek = db.prepare(
    `SELECT COUNT(*) as count FROM workout_sessions WHERE user_id = ? AND date >= date('now', '-7 days')`
  ).get(user.id)

  const lastWeight = db.prepare(
    'SELECT weight_kg, date FROM progress_entries WHERE user_id = ? ORDER BY date DESC LIMIT 1'
  ).get(user.id)

  const activeProgram = db.prepare(
    'SELECT name, duration_weeks FROM programs WHERE user_id = ? AND active = 1 ORDER BY created_at DESC LIMIT 1'
  ).get(user.id)

  const dailyMacros = db.prepare(`
    SELECT
      COALESCE(SUM(mi.protein_g), 0) as protein,
      COALESCE(SUM(mi.carbs_g), 0)   as carbs,
      COALESCE(SUM(mi.fat_g), 0)     as fat,
      COALESCE(SUM(mi.calories), 0)  as calories
    FROM meals m
    JOIN meal_items mi ON mi.meal_id = m.id
    WHERE m.user_id = ? AND m.date = ?
  `).get(user.id, todayStr)

  const userContext = `
=== STATUS DO CAÇADOR: ${user.name.toUpperCase()} ===
Peso atual: ${lastWeight?.weight_kg || user.weight_kg || '?'} kg
Altura: ${user.height_cm || '?'} cm
Objetivo: ${user.goal === 'ganho' ? 'Ganho de massa' : user.goal === 'perda' ? 'Perda de gordura' : user.goal === 'manutenção' ? 'Manutenção' : user.goal || 'Ganho de massa'}
Nível de atividade: ${user.activity || 'moderado'}
Programa ativo: ${activeProgram?.name || 'Nenhum'}
Treinos esta semana: ${sessionsWeek?.count || 0}
Água hoje: ${water?.glasses || 0}/${water?.goal_glasses || 8} copos
Proteína hoje: ${Math.round(dailyMacros?.protein || 0)}g
Carboidratos hoje: ${Math.round(dailyMacros?.carbs || 0)}g
Gordura hoje: ${Math.round(dailyMacros?.fat || 0)}g
Calorias hoje: ${Math.round(dailyMacros?.calories || 0)} kcal
Data: ${todayStr}
========================================`

  try {
    const message = await client.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 1024,
      system: SISTEMA_PROMPT + '\n\n' + userContext,
      messages: messages.map(m => ({ role: m.role, content: m.content })),
    })
    const text = message.content?.[0]?.text || ''
    res.json({ text })
  } catch (err) {
    console.error('Coach error:', err.message)
    res.status(500).json({ error: 'SISTEMA indisponível. Tente novamente.' })
  }
})

module.exports = router
