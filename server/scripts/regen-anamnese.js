#!/usr/bin/env node
/**
 * Regenera o protocolo de anamnese de um ou mais usuários usando os dados já salvos no banco.
 *
 * Uso:
 *   node regen-anamnese.js              → regenera TODOS com anamnese
 *   node regen-anamnese.js 3            → regenera apenas user ID 3
 *   node regen-anamnese.js 3 5 8        → regenera users 3, 5 e 8
 *   node regen-anamnese.js --pending    → regenera apenas os que estão com status 'error' ou 'pending'
 *   node regen-anamnese.js --list       → lista todos os usuários com anamnese (não regenera)
 */

require('dotenv').config({ path: require('path').join(__dirname, '../../.env') })
const Anthropic = require('@anthropic-ai/sdk')
const { getDb } = require('../db/database')
const { buildPrompt } = require('../routes/anamnese')

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

function repairTruncatedJson(raw) {
  let s = raw.replace(/,\s*$/, '')
  const stack = []
  let inString = false, escape = false
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (escape) { escape = false; continue }
    if (c === '\\' && inString) { escape = true; continue }
    if (c === '"') { inString = !inString; continue }
    if (inString) continue
    if (c === '{') stack.push('}')
    else if (c === '[') stack.push(']')
    else if (c === '}' || c === ']') stack.pop()
  }
  if (inString) s += '"'
  s = s.replace(/,(\s*)([}\]])/, '$2')
  while (stack.length) s += stack.pop()
  return s
}

function buildProfileText(user, anamnese) {
  const age = user.birth_date
    ? Math.floor((Date.now() - new Date(user.birth_date)) / 31557600000)
    : null
  const bmi = user.weight_kg && user.height_cm
    ? (user.weight_kg / ((user.height_cm / 100) ** 2)).toFixed(1)
    : null

  const goalLabel = {
    hypertrophy: 'Hipertrofia — ganho de massa muscular',
    strength: 'Força máxima — lifts pesados',
    fat_loss: 'Perda de gordura — recomposição corporal',
    conditioning: 'Condicionamento físico geral',
  }
  const expLabel = {
    beginner: 'Iniciante (0-1 ano)',
    intermediate: 'Intermediário (1-3 anos)',
    advanced: 'Avançado (3+ anos)',
  }
  const equipLabel = {
    full_gym: 'Academia completa (barras, halteres, máquinas)',
    basic_gym: 'Academia básica',
    home: 'Em casa (halteres ajustáveis)',
    minimal: 'Mínimo (peso corporal)',
  }
  const workLabel = {
    sedentary: 'Sedentário (escritório)',
    light: 'Leve',
    moderate: 'Moderado (bastante movimento)',
    heavy: 'Pesado (trabalho físico)',
  }

  return `PERFIL DO ATLETA:
- Nome: ${user.name}
- Sexo: ${user.sex === 'M' || user.sex === 'male' ? 'Masculino' : user.sex === 'F' || user.sex === 'female' ? 'Feminino' : 'Não informado'}
- Idade: ${age ? `${age} anos` : 'Não informada'}
- Peso: ${user.weight_kg ? `${user.weight_kg} kg` : 'Não informado'}
- Altura: ${user.height_cm ? `${user.height_cm} cm` : 'Não informada'}
- IMC: ${bmi || 'Não calculado'}

SAÚDE E ESTILO DE VIDA:
- Lesões / restrições: ${anamnese.injuries || 'Nenhuma reportada'}
- Sono: ${anamnese.sleep_hours || 7}h por noite
- Estresse: ${anamnese.stress_level || 3}/5
- Trabalho: ${workLabel[anamnese.work_type] || 'Sedentário'}

HISTÓRICO DE TREINO:
- Nível: ${expLabel[anamnese.experience_level] || 'Iniciante'}
- Tempo: ${anamnese.experience_years || 0} anos
- Disponibilidade máxima: ${anamnese.days_per_week || 4} dias/semana
- Equipamento: ${equipLabel[anamnese.equipment] || equipLabel.full_gym}

OBJETIVO PRINCIPAL: ${goalLabel[anamnese.primary_goal] || goalLabel.hypertrophy}
- Peso alvo: ${anamnese.target_weight_kg ? `${anamnese.target_weight_kg} kg` : 'Não definido'}

SUPLEMENTOS EM USO: Não informados
PREFERÊNCIAS ALIMENTARES: Não informadas`
}

async function regenUser(user, anamnese) {
  const db = getDb()
  const dpw = anamnese.days_per_week || 4
  const goal = anamnese.primary_goal || 'hypertrophy'

  console.log(`\n[${user.id}] ${user.name} — ${anamnese.experience_level} (${anamnese.experience_years}a) — ${goal} — ${dpw}x/sem`)
  console.log(`     Regenerando protocolo...`)

  db.prepare("UPDATE anamnese SET status='pending' WHERE user_id=?").run(user.id)

  const profile = buildProfileText(user, anamnese)
  const prompt = buildPrompt(profile, false, dpw, goal, anamnese.experience_level, anamnese.experience_years)

  const response = await client.messages.create({
    model: 'claude-opus-4-6',
    max_tokens: 16000,
    system: 'Você é uma equipe de coaching de elite composta por fisiologista, nutricionista esportivo e preparador físico. Tom profissional, direto, baseado em evidências. Retorna APENAS JSON válido quando solicitado. Strings curtas e objetivas.',
    messages: [{ role: 'user', content: prompt }],
  })

  let rawText = response.content[0].text.trim()
  const jsonMatch = rawText.match(/```(?:json)?\s*([\s\S]*?)```/)
  if (jsonMatch) rawText = jsonMatch[1].trim()
  const start = rawText.indexOf('{')
  const end = rawText.lastIndexOf('}')
  if (start !== -1 && end !== -1) rawText = rawText.slice(start, end + 1)

  let result
  try {
    result = JSON.parse(rawText)
  } catch {
    rawText = repairTruncatedJson(rawText)
    result = JSON.parse(rawText)
  }

  db.prepare(`
    UPDATE anamnese SET
      ai_analysis=?, ai_body=?, ai_program=?, ai_diet=?,
      ai_transformation=?, ai_supplements=?, ai_cardio=?,
      status='done'
    WHERE user_id=?
  `).run(
    result.analysis,
    JSON.stringify(result.body_assessment),
    JSON.stringify(result.program),
    JSON.stringify(result.diet),
    result.transformation_study ? JSON.stringify(result.transformation_study) : null,
    result.supplements ? JSON.stringify(result.supplements) : null,
    result.cardio ? JSON.stringify(result.cardio) : null,
    user.id
  )

  // Aplica o programa gerado
  if (result.program?.days?.length) {
    db.prepare('UPDATE programs SET active = 0 WHERE user_id = ?').run(user.id)
    const prog = db.prepare(
      'INSERT INTO programs (user_id, name, duration_weeks, active) VALUES (?,?,?,1)'
    ).run(user.id, result.program.name, result.program.duration_weeks || 8)
    const programId = prog.lastInsertRowid

    const insertDay = db.prepare('INSERT INTO program_days (program_id, weekday, label) VALUES (?,?,?)')
    const insertEx = db.prepare(
      'INSERT INTO program_exercises (program_day_id, name, target_sets, target_reps, order_idx, notes, rest_seconds) VALUES (?,?,?,?,?,?,?)'
    )

    db.transaction(() => {
      for (const day of result.program.days) {
        const d = insertDay.run(programId, day.weekday, day.label)
        const dayId = d.lastInsertRowid
        for (let i = 0; i < (day.exercises || []).length; i++) {
          const ex = day.exercises[i]
          const repMax = ex.rep_range ? parseInt(ex.rep_range.split('-').pop()) : (ex.reps || 8)
          const notes = [
            ex.rep_range ? `${ex.sets}×${ex.rep_range} reps` : '',
            ex.rpe ? `RPE ${ex.rpe}` : '',
            ex.progression || '',
            ex.notes || '',
          ].filter(Boolean).join(' | ')
          insertEx.run(dayId, ex.name, ex.sets || 3, repMax, i, notes, ex.rest_seconds || 120)
        }
      }
    })()
    console.log(`     ✅ Programa "${result.program.name}" salvo (${result.program.days.length} dias)`)
  } else {
    console.log(`     ✅ Protocolo salvo (sem programa de treino)`)
  }
}

async function main() {
  const db = getDb()
  const args = process.argv.slice(2)

  // --list: só mostra usuários
  if (args.includes('--list')) {
    const rows = db.prepare(`
      SELECT u.id, u.name, u.email, a.experience_level, a.experience_years,
             a.primary_goal, a.days_per_week, a.status,
             a.ai_program IS NOT NULL as has_program
      FROM anamnese a
      JOIN users u ON u.id = a.user_id
      ORDER BY u.id
    `).all()
    console.log('\n📋 Usuários com anamnese:\n')
    console.log('ID  | Nome                | Nível          | Anos | Objetivo      | Dias | Status    | Prog')
    console.log('----+---------------------+----------------+------+---------------+------+-----------+-----')
    for (const r of rows) {
      const name = (r.name || '').padEnd(19).slice(0, 19)
      const lvl = (r.experience_level || '').padEnd(14).slice(0, 14)
      const goal = (r.primary_goal || '').padEnd(13).slice(0, 13)
      const status = (r.status || '').padEnd(9).slice(0, 9)
      console.log(`${String(r.id).padStart(3)} | ${name} | ${lvl} | ${String(r.experience_years || 0).padStart(4)} | ${goal} | ${String(r.days_per_week || 0).padStart(4)} | ${status} | ${r.has_program ? '✅' : '❌'}`)
    }
    console.log(`\nTotal: ${rows.length} usuários`)
    process.exit(0)
  }

  // Busca usuários a regenerar
  let users = []

  if (args.includes('--pending')) {
    // Apenas erros ou pendentes
    users = db.prepare(`
      SELECT u.*, a.id as anamnese_id, a.experience_level, a.experience_years,
             a.days_per_week, a.primary_goal, a.target_weight_kg, a.equipment,
             a.injuries, a.sleep_hours, a.stress_level, a.work_type, a.status
      FROM anamnese a JOIN users u ON u.id = a.user_id
      WHERE a.status IN ('error', 'pending') OR a.ai_program IS NULL
      ORDER BY u.id
    `).all()
  } else if (args.length > 0 && !args[0].startsWith('--')) {
    // IDs específicos
    const ids = args.map(Number).filter(Boolean)
    users = db.prepare(`
      SELECT u.*, a.id as anamnese_id, a.experience_level, a.experience_years,
             a.days_per_week, a.primary_goal, a.target_weight_kg, a.equipment,
             a.injuries, a.sleep_hours, a.stress_level, a.work_type, a.status
      FROM anamnese a JOIN users u ON u.id = a.user_id
      WHERE u.id IN (${ids.map(() => '?').join(',')})
      ORDER BY u.id
    `).all(...ids)
  } else {
    // Todos com anamnese
    users = db.prepare(`
      SELECT u.*, a.id as anamnese_id, a.experience_level, a.experience_years,
             a.days_per_week, a.primary_goal, a.target_weight_kg, a.equipment,
             a.injuries, a.sleep_hours, a.stress_level, a.work_type, a.status
      FROM anamnese a JOIN users u ON u.id = a.user_id
      ORDER BY u.id
    `).all()
  }

  if (!users.length) {
    console.log('Nenhum usuário encontrado para regenerar.')
    process.exit(0)
  }

  console.log(`\n⚡ LevelFit — Regeneração de Anamnese`)
  console.log(`📋 ${users.length} usuário(s) para processar\n`)

  let ok = 0, fail = 0
  for (const u of users) {
    try {
      await regenUser(u, u)
      ok++
      if (users.length > 1) await new Promise(r => setTimeout(r, 1500)) // rate limit
    } catch(e) {
      console.error(`     ❌ ERRO: ${e.message}`)
      try { db.prepare("UPDATE anamnese SET status='error' WHERE user_id=?").run(u.id) } catch {}
      fail++
    }
  }

  console.log(`\n━━━ Concluído: ${ok} ✅  ${fail} ❌ ━━━\n`)
  process.exit(fail > 0 ? 1 : 0)
}

main().catch(e => { console.error(e); process.exit(1) })
