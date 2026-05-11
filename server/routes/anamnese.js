const express = require('express')
const router = express.Router()
const Anthropic = require('@anthropic-ai/sdk')
const path = require('path')
const fs = require('fs')
const { requireAuth } = require('../middleware/auth')
const { getDb } = require('../db/database')
const { UPLOADS_DIR } = require('../middleware/upload')

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

// Tenta fechar um JSON truncado (response cortado pelo limite de tokens)
function repairTruncatedJson(raw) {
  // Remove trailing vírgulas antes de fechar
  let s = raw.replace(/,\s*$/, '')

  // Rastreia profundidade de arrays/objetos e strings abertas
  const stack = []
  let inString = false
  let escape = false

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

  // Se estava no meio de uma string, fecha ela
  if (inString) s += '"'

  // Remove trailing vírgulas novamente após possível string fechada
  s = s.replace(/,(\s*)([}\]])/, '$2')

  // Fecha todos os brackets/braces abertos na ordem reversa
  while (stack.length) s += stack.pop()

  return s
}

// Resolve DB file_path (/uploads/userId/file.jpg) → absolute filesystem path
function resolveFilePath(filePath) {
  // filePath stored as "/uploads/1/1234.jpg", files live in server/uploads/
  return path.join(UPLOADS_DIR, '..', filePath)
}

function mimeFromPath(filePath) {
  const ext = path.extname(filePath).toLowerCase()
  return { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' }[ext] || 'image/jpeg'
}

// Load user's existing body photos (front, side, back) as base64 for Claude.
// Cada imagem vem com `kind: 'body' | 'selfie'` para a IA NUNCA confundir selfie com foto corporal.
function loadBodyPhotos(userId) {
  const db = getDb()
  const images = []
  for (const type of ['front', 'side', 'back']) {
    const row = db.prepare(
      'SELECT file_path FROM body_photos WHERE user_id = ? AND type = ? ORDER BY taken_at DESC LIMIT 1'
    ).get(userId, type)
    if (!row) continue
    const fullPath = resolveFilePath(row.file_path)
    if (!fs.existsSync(fullPath)) continue
    try {
      const data = fs.readFileSync(fullPath).toString('base64')
      images.push({ kind: 'body', type, mediaType: mimeFromPath(row.file_path), data })
    } catch {}
  }
  return images
}

// Carrega a selfie (avatar) do usuário, se existir. É SEMPRE um rosto — não usar para análise corporal.
function loadSelfie(user) {
  if (!user?.avatar_path) return null
  const fullPath = resolveFilePath(user.avatar_path)
  if (!fs.existsSync(fullPath)) return null
  try {
    const data = fs.readFileSync(fullPath).toString('base64')
    return { kind: 'selfie', type: 'face', mediaType: mimeFromPath(user.avatar_path), data }
  } catch { return null }
}

const SPLIT_GUIDE = {
  3: 'Upper A (2ª) → Lower A (4ª) → Upper B (6ª). Na semana seguinte alterne: Lower B (2ª) → Upper A (4ª) → Lower A (6ª)',
  4: 'Upper A (2ª) → Lower A (3ª) → Upper B (5ª) → Lower B (6ª). Descanso 4ª, Sáb/Dom',
  5: 'Upper A (2ª) → Lower A (3ª) → Upper B (4ª) → Lower B (5ª) → Upper C ou Lower C (6ª). Descanso Sáb/Dom. OBRIGATÓRIO: gerar 5 dias de treino distintos.',
  6: 'Upper A (2ª) → Lower A (3ª) → Upper B (4ª) → Lower B (5ª) → Upper C (6ª) → Lower C (Sáb)',
}

const SCHEDULE_EXAMPLE = {
  3: '{"seg":"upper_a","ter":"descanso","qua":"lower_a","qui":"descanso","sex":"upper_b","sab":"descanso","dom":"descanso"}',
  4: '{"seg":"upper_a","ter":"lower_a","qua":"descanso","qui":"upper_b","sex":"lower_b","sab":"descanso","dom":"descanso"}',
  5: '{"seg":"upper_a","ter":"lower_a","qua":"upper_b","qui":"lower_b","sex":"upper_c","sab":"descanso","dom":"descanso"}',
  6: '{"seg":"upper_a","ter":"lower_a","qua":"upper_b","qui":"lower_b","sex":"upper_c","sab":"lower_c","dom":"descanso"}',
}

function buildPrompt(profile, hasBody, hasSelfie, daysAvailable, goal, experienceLevel, experienceYears, timeExpectation) {
  const hasPhoto = hasBody // compat
  const clampedDpw = Math.min(Math.max(daysAvailable, 3), 6)
  const scheduleExample = SCHEDULE_EXAMPLE[clampedDpw] || SCHEDULE_EXAMPLE[4]

  const calTarget = goal === 'fat_loss'
    ? 'déficit de 400-500 kcal abaixo do TDEE'
    : goal === 'hypertrophy'
    ? 'superávit conservador de 200-300 kcal acima do TDEE'
    : 'manutenção calórica (igual ao TDEE)'

  // Determina nível real pelo tempo de experiência — ignora o label se inconsistente
  const realYears = parseFloat(experienceYears) || 0
  const realLevel = realYears >= 3 ? 'advanced' : realYears >= 1 ? 'intermediate' : 'beginner'

  const levelContext = {
    beginner: `NÍVEL INICIANTE (${realYears} ano${realYears !== 1 ? 's' : ''} de treino):
  • Foco em aprendizado motor e técnica. Progressão linear simples (adiciona peso toda semana).
  • Exercícios: majoritariamente máquinas e movimentos guiados. Mínimo de livre + barra no início.
  • Séries: 3×8-12 na maioria. Nada acima de RPE 8. Sem técnicas avançadas.
  • Evitar: Levantamento terra pesado, agachamento livre com carga alta, movimentos olímpicos.
  • Exemplo de compostos adequados: Leg Press, Supino na máquina, Puxada no cabo, Desenvolvimento na máquina.`,

    intermediate: `NÍVEL INTERMEDIÁRIO (${realYears} ano${realYears !== 1 ? 's' : ''} de treino — NÃO É INICIANTE):
  • O atleta já tem base técnica sólida. Progressão linear começa a falhar — usar periodização ondulada ou DUP.
  • Exercícios: movimentos com barra e halter livres como base. Máquinas apenas como acessório.
  • Séries e reps VARIADAS entre sessões: Upper A pode ser 4×4-6 (força), Upper B pode ser 3×8-12 (hipertrofia).
  • Técnicas aplicáveis: drop set nos acessórios, rest-pause, supersets de antagonistas.
  • OBRIGATÓRIO variar os compostos entre as sessões:
    Upper A ≠ Upper B (ex: A usa Supino com Barra, B usa Supino Inclinado com Halteres ou Paralela com Peso)
    Lower A ≠ Lower B (ex: A usa Agachamento Livre, B usa Levantamento Terra ou Búlgaro)
  • RPE entre 7-9 nos principais. Descanso 2-4min nos compostos.`,

    advanced: `NÍVEL AVANÇADO (${realYears} ano${realYears !== 1 ? 's' : ''} de treino):
  • Progressão lenta e não-linear. Requer periodização sofisticada (bloco, conjugado ou DUP).
  • Exercícios: todos os movimentos com barra, halter, cabos e máquinas usados estrategicamente.
  • Volume alto e intensidade alta. Técnicas avançadas obrigatórias: ondulação de volume/intensidade por semana.
  • Upper A e B DEVEM ter compostos, faixas de rep e foco completamente distintos.
  • RPE 8-9,5 nos principais. Possível uso de AMRAP na última série para auto-regulação.
  • Pode incluir variações técnicas: Sumo Terra, Close-grip Bench, Paused Squat, etc.`,
  }[realLevel]

  // Seed de variação para evitar programas idênticos
  const variationSeed = Math.floor(Math.random() * 1000)
  const compoundVariations = [
    'Supino Reto com Barra, Supino Inclinado com Halteres',
    'Supino com Halteres, Paralela com Peso, Crucifixo Inclinado',
    'Supino Inclinado com Barra, Supino Reto com Halteres, Crossover',
  ][variationSeed % 3]

  return `Você é um coach de alto rendimento. Analise este perfil ESPECÍFICO e crie um protocolo 100% personalizado — diferente de qualquer protocolo genérico.

SEED DE VARIAÇÃO: ${variationSeed} — use este número para variar suas escolhas de exercícios. Cada protocolo deve ser único.

${profile}

━━━ IMAGENS ENVIADAS ━━━
${hasSelfie ? '• SELFIE (rosto): disponível. Use SOMENTE para inferir idade aparente, sinais de sono/fadiga, retenção facial. JAMAIS use a selfie para estimar % de gordura, desenvolvimento muscular ou composição corporal.' : '• SELFIE: não enviada.'}
${hasBody ? `• FOTOS CORPORAIS: ${hasBody ? 'disponíveis' : 'ausentes'}. Use-as para análise visual corporal obrigatória.` : '• FOTOS CORPORAIS: NÃO enviadas. Faça a avaliação SEM estimar visualmente composição corporal — baseie-se APENAS nos dados numéricos (peso, altura, IMC, sexo, idade, nível, histórico). Em "body_assessment.estimated_bf_pct" devolva uma FAIXA ampla baseada em IMC+sexo (ex.: "18-24%") e em "posture_notes" retorne string vazia. NÃO invente observações visuais.'}

${hasBody ? `ANÁLISE VISUAL OBRIGATÓRIA (fotos corporais):
Avalie: % gordura estimada, desenvolvimento muscular por grupo, desequilíbrios, postura. Use isso para definir os grupos prioritários no treino.` : ''}

━━━ NÍVEL DO ATLETA ━━━
${levelContext}

━━━ FREQUÊNCIA SEMANAL ━━━
Disponibilidade máxima: ${daysAvailable} dias. Defina a frequência IDEAL para este perfil específico:
- Se sono < 6h ou estresse 4-5/5: reduza 1 dia e priorize recuperação
- Iniciante: 3x ideal | Intermediário: 4x ideal | Avançado: 4-6x
Split conforme frequência:
  3x → ${SPLIT_GUIDE[3]}
  4x → ${SPLIT_GUIDE[4]}
  5x → ${SPLIT_GUIDE[5]}
  6x → ${SPLIT_GUIDE[6]}

━━━ SELEÇÃO DE EXERCÍCIOS ━━━
PROIBIDO repetir o mesmo composto principal em sessões diferentes do mesmo dia (Upper A ≠ Upper B, Lower A ≠ Lower B).
Sugestão de variação para compostos de empurrar (use conforme nível): ${compoundVariations}
Adapte TUDO ao equipamento disponível: ${profile.includes('Academia completa') ? 'academia completa — use barra, halter, máquinas e cabos' : profile.includes('básica') ? 'academia básica — priorize barra e halteres' : profile.includes('Em casa') ? 'home gym — halteres e peso corporal' : 'peso corporal apenas'}
Respeite TODAS as lesões/restrições informadas — substitua qualquer exercício que as afete.

━━━ FILOSOFIA DE TREINO ━━━
• Compostos pesados (base): 3-5 séries × faixa de rep conforme nível
• Secundários: 3-4 séries × faixa acima
• Acessórios: 3 séries × 8-15 reps
• Descanso: 3-5min compostos, 60-90s acessórios
• Progressão explícita em cada exercício (ex: "+2.5kg ao atingir X reps em TODAS séries")
• Máximo 5-6 exercícios por sessão

━━━ SUPLEMENTAÇÃO ━━━
• Creatina monohidratada 5g/dia — OBRIGATÓRIA independente do objetivo
• Adicione apenas o que tem evidência sólida para este perfil e objetivo específico
• Não exagere — máximo 4-5 suplementos total

━━━ NUTRIÇÃO (PRECISÃO OBRIGATÓRIA — NÃO ERRE ARITMÉTICA) ━━━
PASSO 1 — TMB via Mifflin-St Jeor:
  Homem: TMB = (10×peso_kg) + (6.25×altura_cm) − (5×idade) + 5
  Mulher: TMB = (10×peso_kg) + (6.25×altura_cm) − (5×idade) − 161
PASSO 2 — Multiplicador de atividade (baseado em "work_type" + frequência de treino):
  Sedentário=1.2 | Leve=1.375 | Moderado=1.55 | Intenso=1.725
  TDEE = TMB × multiplicador (arredonde para inteiro).
PASSO 3 — Calorias alvo:
  Meta: ${calTarget}
  daily_calories = TDEE ± ajuste. Arredonde para múltiplo de 10.
PASSO 4 — Macros (use SEMPRE peso_atual_kg, NUNCA peso_alvo):
  protein_g = round(2.0 × peso_atual_kg)    // máx 2.2g/kg só para avançados em bulking
  fat_g     = round(0.8 × peso_atual_kg)    // mínimo 0.6, máximo 1.0g/kg
  kcal_prot = protein_g × 4
  kcal_fat  = fat_g × 9
  carbs_g   = round( (daily_calories − kcal_prot − kcal_fat) / 4 )    // residual
  fiber_g   = round(14 × daily_calories / 1000)                       // 14g por 1000kcal
PASSO 5 — VERIFICAÇÃO OBRIGATÓRIA antes de emitir o JSON:
  Calcule: check_kcal = protein_g×4 + carbs_g×4 + fat_g×9
  |check_kcal − daily_calories| DEVE ser ≤ 2% de daily_calories. Se não for, AJUSTE carbs_g.
  Se carbs_g resultar < 80g (exceto em cetogênica explícita), REDUZA fat_g para 0.7×peso_kg e recalcule.
PASSO 6 — 4-5 refeições com alimentos brasileiros reais e acessíveis.
  • Exclua COMPLETAMENTE os alimentos informados em "NÃO consome" — sem exceção.
  • Adapte ao orçamento mensal informado (alimentos caros só se couber).
  • Para cada alimento informe: name, grams, protein_g, carbs_g, fat_g, kcal.
  • Os macros de cada alimento devem ser FISIOLOGICAMENTE corretos (ex.: 100g peito de frango grelhado ≈ 31P/0C/3.6G/165kcal; 100g arroz branco cozido ≈ 2.5P/28C/0.3G/130kcal; 1 ovo ~50g ≈ 6P/0.5C/5G/70kcal; 100g batata-doce cozida ≈ 2P/20C/0.1G/90kcal; 15g azeite ≈ 0P/0C/15G/135kcal). Use tabela TACO/USDA como referência mental.
  • A soma dos macros das refeições deve bater com o total diário (tolerância ±5%).

━━━ CARDIO ━━━
Avalie necessidade real: objetivo, % gordura estimado, condicionamento aparente.
Hipertrofia + intermediário/avançado sem excesso de gordura: cardio mínimo ou opcional.
Perda de gordura ou alto %BF: 2-4x/semana em dias de descanso.
Sempre especifique tipo, duração, intensidade, timing e FC alvo.

━━━ TRANSFORMAÇÃO ━━━
PRAZO DEFINIDO PELO ATLETA: ${timeExpectation ? `"${timeExpectation}"` : 'não informado — use o mais realista e justifique'}
• Use EXATAMENTE o prazo informado pelo atleta como "realistic_timeline" — NÃO substitua nem contradiga.
• Se o prazo for cientificamente impossível (ex.: 10kg de músculo em 1 mês): aceite o prazo como meta, mas em "limiting_factors" deixe claro por que os marcos serão parciais. Nunca recuse ou reescreva o prazo.
• Se o atleta não informou prazo: proponha um realista baseado no PIOR cenário genético.
Marcos realistas em 1 mês, metade do prazo e prazo total (adapte os marcos ao prazo informado).
Fatores limitantes específicos (sono, estresse, genética, histórico, aderência).

━━━ SAÍDA ━━━
Retorne SOMENTE JSON válido, sem markdown. Strings curtas (máx 2 frases). Máx ~12.000 tokens.
WEEKDAY: 0=Seg, 1=Ter, 2=Qua, 3=Qui, 4=Sex, 5=Sáb, 6=Dom. Primeiro treino sempre weekday=0.
CHECKLIST FINAL antes de responder (faça mentalmente, sem escrever):
 1) daily_calories ≈ protein_g×4 + carbs_g×4 + fat_g×9  (tolerância ±2%)
 2) Soma das kcal das refeições ≈ daily_calories (±5%)
 3) Nenhum alimento da lista "NÃO consome" aparece
 4) realistic_timeline = prazo informado pelo atleta (quando informado)
 5) Se não há foto corporal: posture_notes = "" e estimated_bf_pct é faixa baseada em IMC
 6) days_per_week casa com a quantidade de dias reais em "days[]" (não-descanso no schedule)
 7) Nenhum exercício conflita com as lesões informadas
 8) tmb_calculated e tdee_calculated são inteiros coerentes com a fórmula Mifflin-St Jeor

{
  "analysis": "Avaliação técnica em 2-3 parágrafos. Tom de coach de elite. Mencione o nível REAL do atleta e o que isso implica no protocolo.",
  "body_assessment": {
    "estimated_bf_pct": "X-Y%",
    "strengths": ["ponto forte específico deste atleta"],
    "priority_areas": ["grupo que precisa de foco específico"],
    "posture_notes": "${hasPhoto ? 'observações da foto' : ''}"
  },
  "transformation_study": {
    "realistic_timeline": "prazo com justificativas específicas deste perfil",
    "projected_description": "como o corpo desta pessoa específica estará ao final — 2-3 frases vívidas",
    "key_milestones": ["1 mês: ...", "3 meses: ...", "prazo total: ..."],
    "limiting_factors": ["fator limitante 1 específico", "fator limitante 2 específico"]
  },
  "program": {
    "name": "Nome criativo do programa baseado no perfil",
    "split_type": "upper_lower",
    "duration_weeks": 8,
    "days_per_week": ${clampedDpw},
    "schedule": ${scheduleExample},
    "days": [
      {
        "key": "upper_a",
        "label": "Upper A — [foco específico ex: Empurrar Horizontal / Força]",
        "weekday": 0,
        "exercises": [
          {
            "name": "Exercício adequado ao nível e equipamento",
            "sets": 4,
            "rep_range": "faixa adequada ao nível",
            "rpe": 8,
            "rest_seconds": 180,
            "progression": "regra de progressão explícita",
            "notes": "dica técnica específica e útil"
          }
        ]
      }
    ]
  },
  "diet": {
    "daily_calories": 0,
    "protein_g": 0,
    "carbs_g": 0,
    "fat_g": 0,
    "fiber_g": 0,
    "tmb_calculated": 0,
    "tdee_calculated": 0,
    "strategy": "estratégia nutricional em 1-2 frases",
    "budget_adaptation": "como o plano foi adaptado ao orçamento",
    "meals": [
      {
        "meal_type": "breakfast",
        "name": "Café da Manhã",
        "time": "07:00",
        "target_calories": 0,
        "target_protein_g": 0,
        "foods": [{"name": "alimento real brasileiro", "grams": 0, "protein_g": 0, "carbs_g": 0, "fat_g": 0, "kcal": 0}]
      }
    ]
  },
  "supplements": [
    {"name": "Creatina Monohidratada", "dose": "5g/dia", "timing": "qualquer horário", "reason": "obrigatória — força, volume e recuperação", "priority": "essencial"}
  ],
  "cardio": {
    "recommended": true,
    "reason": "justificativa específica para este perfil",
    "sessions_per_week": 2,
    "protocol": [{"type": "tipo", "duration_minutes": 30, "intensity": "moderada", "timing": "quando fazer", "notes": "FC alvo e observações"}]
  }
}`
}

// POST /api/anamnese/generate — saves form data immediately, fires AI in background
router.post('/generate', requireAuth, async (req, res) => {
  const db = getDb()
  const user = req.user
  const {
    injuries, sleep_hours, stress_level, work_type,
    experience_level, experience_years, days_available, equipment,
    primary_goal, target_weight_kg,
    goal_description,
    lifestyle_description,
    time_expectation,
    food_likes,
    food_dislikes,
    monthly_budget,
    hunger_difficulty,
    supplements,
  } = req.body
  const dpw = parseInt(days_available) || 4

  const age = user.birth_date
    ? Math.floor((Date.now() - new Date(user.birth_date)) / 31557600000)
    : null

  const weight = parseFloat(target_weight_kg) || user.weight_kg || null
  const bmi = weight && user.height_cm
    ? (weight / ((user.height_cm / 100) ** 2)).toFixed(1)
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
    basic_gym: 'Academia básica (barras e halteres, sem máquinas)',
    home: 'Em casa (halteres ajustáveis)',
    minimal: 'Mínimo (peso corporal)',
  }

  const profile = `PERFIL DO ATLETA:
- Nome: ${user.name}
- Sexo: ${user.sex === 'M' ? 'Masculino' : user.sex === 'F' ? 'Feminino' : 'Não informado'}
- Idade: ${age ? `${age} anos` : 'Não informada'}
- Peso: ${weight ? `${weight} kg` : 'Não informado'}
- Altura: ${user.height_cm ? `${user.height_cm} cm` : 'Não informada'}
- IMC: ${bmi || 'Não calculado'}

SAÚDE E ESTILO DE VIDA:
- Lesões / restrições: ${injuries || 'Nenhuma reportada'}
- Sono: ${sleep_hours || 7}h por noite
- Estresse: ${stress_level || 3}/5
- Trabalho: ${{ sedentary: 'Sedentário (escritório)', light: 'Leve', moderate: 'Moderado (bastante movimento)', heavy: 'Pesado (trabalho físico)' }[work_type] || 'Sedentário'}
${lifestyle_description ? `- Rotina diária (em suas próprias palavras): "${lifestyle_description}"` : ''}
${hunger_difficulty ? `- Relação com fome/saciedade: "${hunger_difficulty}"` : ''}

HISTÓRICO DE TREINO:
- Nível: ${expLabel[experience_level] || 'Iniciante'}
- Tempo: ${experience_years || 0} anos
- Disponibilidade máxima: ${dpw} dias/semana (defina a frequência ideal para o perfil)
- Equipamento: ${equipLabel[equipment] || equipLabel.full_gym}

OBJETIVO PRINCIPAL: ${goalLabel[primary_goal] || goalLabel.hypertrophy}
- Peso alvo: ${target_weight_kg ? `${target_weight_kg} kg` : 'Não definido'}
${goal_description ? `- Objetivo em suas próprias palavras: "${goal_description}"` : ''}
${time_expectation ? `- Expectativa de prazo do atleta: "${time_expectation}"` : ''}

SUPLEMENTOS EM USO ATUALMENTE: ${Array.isArray(supplements) && supplements.length && !supplements.includes('nenhum') ? supplements.join(', ') : 'Nenhum'}

ALIMENTAÇÃO:
${food_likes ? `- Alimentos que gosta e consome: "${food_likes}"` : '- Preferências alimentares: Não informadas'}
${food_dislikes ? `- Alimentos que NÃO consome (EXCLUIR completamente do plano): "${food_dislikes}"` : '- Restrições alimentares: Nenhuma informada'}
${monthly_budget ? `- Orçamento mensal para alimentação: ${monthly_budget}` : '- Orçamento mensal: Não informado'}`

  // Upsert record immediately with status='pending', clearing previous AI results
  try {
    const existing = db.prepare('SELECT id FROM anamnese WHERE user_id = ?').get(user.id)
    if (existing) {
      db.prepare(`
        UPDATE anamnese SET
          injuries=?, sleep_hours=?, stress_level=?, work_type=?,
          experience_level=?, experience_years=?, days_per_week=?, equipment=?,
          primary_goal=?, target_weight_kg=?,
          ai_analysis=NULL, ai_body=NULL, ai_program=NULL, ai_diet=NULL, ai_transformation=NULL,
          status='pending', created_at=datetime('now')
        WHERE user_id=?
      `).run(
        injuries || null, sleep_hours || 7, stress_level || 3, work_type || 'sedentary',
        experience_level || 'beginner', experience_years || 0, dpw, equipment || 'full_gym',
        primary_goal || 'hypertrophy', target_weight_kg || null,
        user.id
      )
    } else {
      db.prepare(`
        INSERT INTO anamnese (
          user_id, injuries, sleep_hours, stress_level, work_type,
          experience_level, experience_years, days_per_week, equipment,
          primary_goal, target_weight_kg, status
        ) VALUES (?,?,?,?,?,?,?,?,?,?,?,'pending')
      `).run(
        user.id, injuries || null, sleep_hours || 7, stress_level || 3, work_type || 'sedentary',
        experience_level || 'beginner', experience_years || 0, dpw, equipment || 'full_gym',
        primary_goal || 'hypertrophy', target_weight_kg || null
      )
    }
  } catch (dbErr) {
    console.error('[Anamnese] Error saving initial record:', dbErr)
    return res.status(500).json({ error: 'Erro ao salvar avaliação' })
  }

  // Respond immediately — AI runs in background
  res.json({ status: 'pending' })

  // Background AI generation
  setImmediate(async () => {
    try {
      const bodyPhotos = loadBodyPhotos(user.id)
      const selfie = loadSelfie(user)
      const hasBody = bodyPhotos.length > 0
      const hasSelfie = !!selfie

      // Ordem: selfie primeiro (se houver), depois fotos corporais.
      // Cada imagem é acompanhada de um rótulo EXPLÍCITO para a IA não confundir.
      const messageContent = []
      if (selfie) {
        messageContent.push({
          type: 'image',
          source: { type: 'base64', media_type: selfie.mediaType, data: selfie.data },
        })
        messageContent.push({
          type: 'text',
          text: 'IMAGEM ACIMA = SELFIE (rosto do atleta). USO PERMITIDO: estimar idade aparente, composição facial (retenção/inchaço), sinais de sono/fadiga. PROIBIDO: usar para avaliar composição corporal, % de gordura ou desenvolvimento muscular — isso exige foto de corpo inteiro.',
        })
      }
      for (const img of bodyPhotos) {
        messageContent.push({
          type: 'image',
          source: { type: 'base64', media_type: img.mediaType, data: img.data },
        })
        messageContent.push({
          type: 'text',
          text: `IMAGEM ACIMA = FOTO CORPORAL (${img.type}). Use para avaliação de % de gordura, desenvolvimento muscular por grupo, desequilíbrios e postura.`,
        })
      }
      messageContent.push({ type: 'text', text: buildPrompt(profile, hasBody, hasSelfie, dpw, primary_goal, experience_level, experience_years, time_expectation) })

      const response = await client.messages.create({
        model: 'claude-opus-4-6',
        max_tokens: 16000,
        system: 'Você é uma equipe de coaching de elite composta por um fisiologista do exercício, nutricionista esportivo e preparador físico de alto rendimento, com décadas de experiência combinada em transformação física baseada em evidências científicas. Seu tom é profissional, direto e autoritativo — como um especialista que respeita a inteligência do atleta e entrega diagnósticos e protocolos com precisão clínica. Sem metáforas, sem referências pop, sem romantismo: apenas ciência aplicada e protocolos que funcionam. Sempre em português brasileiro. Retorna APENAS JSON válido quando solicitado. REGRAS ABSOLUTAS: (1) Precisão aritmética — toda conta de macros e kcal deve fechar matematicamente (tolerância máxima ±2% em daily_calories, ±5% por refeição). Revise antes de responder. (2) Respeite o prazo informado pelo atleta — não o reescreva. (3) Nunca use uma selfie (rosto) para avaliar composição corporal. (4) Nunca inclua alimentos que o atleta declarou não consumir. (5) Mantenha strings curtas e objetivas para não ultrapassar o limite de tokens.',
        messages: [{ role: 'user', content: messageContent }],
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
      } catch (parseErr) {
        console.warn('[Anamnese] JSON parse falhou, tentando reparar...', parseErr.message)
        rawText = repairTruncatedJson(rawText)
        result = JSON.parse(rawText)
      }

      const bgDb = getDb()

      // Save AI results and mark as done
      bgDb.prepare(`
        UPDATE anamnese SET
          ai_analysis=?, ai_body=?, ai_program=?, ai_diet=?, ai_transformation=?, ai_supplements=?, ai_cardio=?,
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

      // Auto-apply the generated program
      if (result.program?.days?.length) {
        bgDb.prepare('UPDATE programs SET active = 0 WHERE user_id = ?').run(user.id)
        const prog = bgDb.prepare(
          'INSERT INTO programs (user_id, name, duration_weeks, active) VALUES (?,?,?,1)'
        ).run(user.id, result.program.name, result.program.duration_weeks || 8)
        const programId = prog.lastInsertRowid

        const insertDay = bgDb.prepare(
          'INSERT INTO program_days (program_id, weekday, label) VALUES (?,?,?)'
        )
        const insertEx = bgDb.prepare(
          'INSERT INTO program_exercises (program_day_id, name, target_sets, target_reps, order_idx, notes, rest_seconds) VALUES (?,?,?,?,?,?,?)'
        )

        bgDb.transaction(() => {
          for (const day of result.program.days) {
            const d = insertDay.run(programId, day.weekday, day.label)
            const dayId = d.lastInsertRowid
            for (let i = 0; i < (day.exercises || []).length; i++) {
              const ex = day.exercises[i]
              const repMax = ex.rep_range
                ? parseInt(ex.rep_range.split('-').pop())
                : (ex.reps || 8)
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
      }

      console.log(`[Anamnese] Protocolo gerado com sucesso para user ${user.id}`)
    } catch (err) {
      console.error(`[Anamnese] Background AI error para user ${user.id}:`, err.message)
      try {
        getDb().prepare("UPDATE anamnese SET status='error' WHERE user_id=?").run(user.id)
      } catch {}
    }
  })
})

// POST /api/anamnese/apply-program — saves AI program to programs table
router.post('/apply-program', requireAuth, (req, res) => {
  const { program } = req.body
  if (!program?.days?.length) return res.status(400).json({ error: 'Programa inválido' })

  const db = getDb()
  // Deactivate all existing programs
  db.prepare('UPDATE programs SET active = 0 WHERE user_id = ?').run(req.user.id)

  // Create program
  const prog = db.prepare(
    'INSERT INTO programs (user_id, name, duration_weeks, active) VALUES (?,?,?,1)'
  ).run(req.user.id, program.name, program.duration_weeks || 8)

  const programId = prog.lastInsertRowid

  const insertDay = db.prepare(
    'INSERT INTO program_days (program_id, weekday, label) VALUES (?,?,?)'
  )
  const insertEx = db.prepare(
    'INSERT INTO program_exercises (program_day_id, name, target_sets, target_reps, order_idx, notes, rest_seconds) VALUES (?,?,?,?,?,?,?)'
  )

  db.transaction(() => {
    for (const day of program.days) {
      const d = insertDay.run(programId, day.weekday, day.label)
      const dayId = d.lastInsertRowid
      for (let i = 0; i < (day.exercises || []).length; i++) {
        const ex = day.exercises[i]
        const repMax = ex.rep_range
          ? parseInt(ex.rep_range.split('-').pop())
          : (ex.reps || 8)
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

  res.json({ ok: true, program_id: programId })
})

// GET /api/anamnese/latest
router.get('/latest', requireAuth, (req, res) => {
  const db = getDb()
  const row = db.prepare('SELECT * FROM anamnese WHERE user_id = ? ORDER BY created_at DESC LIMIT 1').get(req.user.id)
  if (!row) return res.json(null)
  res.json({
    ...row,
    body_assessment: row.ai_body ? JSON.parse(row.ai_body) : null,
    program: row.ai_program ? JSON.parse(row.ai_program) : null,
    diet: row.ai_diet ? JSON.parse(row.ai_diet) : null,
    transformation_study: row.ai_transformation ? JSON.parse(row.ai_transformation) : null,
    supplements: row.ai_supplements ? JSON.parse(row.ai_supplements) : null,
    cardio: row.ai_cardio ? JSON.parse(row.ai_cardio) : null,
    analysis: row.ai_analysis,
  })
})

// PT → EN exercise name translation
// A função usa longest-match-first — termos mais específicos ganham sobre genéricos
const PT_EN = {
  // ── PEITO ──────────────────────────────────────────────────────────────────
  'supino inclinado com halter': 'incline dumbbell press',
  'supino com halter inclinado': 'incline dumbbell press',
  'supino reto com halter': 'dumbbell bench press',
  'supino com halter reto': 'dumbbell bench press',
  'supino com halter': 'dumbbell bench press',         // qualquer supino com halteres
  'supino declinado com halter': 'decline dumbbell press',
  'supino com halter declinado': 'decline dumbbell press',
  'supino inclinado': 'incline barbell bench press',
  'supino declinado': 'decline barbell bench press',
  'supino reto': 'barbell bench press',
  'supino': 'barbell bench press',
  'crucifixo inclinado': 'incline dumbbell flyes',
  'crucifixo': 'dumbbell flyes',
  'voador': 'pec deck',
  'cross over alto': 'cable crossovers',
  'cross over baixo': 'cable crossovers',
  'cross over': 'cable crossovers',
  'flexão de braço': 'push-ups',
  'flexão': 'push-ups',
  'pullover': 'dumbbell pullover',

  // ── PERNAS ─────────────────────────────────────────────────────────────────
  'agachamento búlgaro com halter': 'split squat with dumbbells',
  'agachamento búlgaro': 'split squat with dumbbells',
  'agachamento bulgaro com halter': 'split squat with dumbbells',
  'agachamento bulgaro': 'split squat with dumbbells',
  'agachamento sumô': 'sumo squat',
  'agachamento sumo': 'sumo squat',
  'agachamento goblet': 'goblet squat',
  'agachamento frontal': 'front squat',
  'agachamento livre': 'barbell squat',
  'agachamento': 'barbell squat',
  'leg press 45': 'leg press',
  'leg press': 'leg press',
  'cadeira extensora': 'leg extensions',
  'cadeira flexora': 'seated leg curl',
  'mesa flexora em pé': 'standing leg curl',
  'mesa flexora': 'lying leg curls',
  'cadeira adutora': 'hip adduction',
  'cadeira abdutora': 'hip abduction',
  'hack squat': 'hack squat',
  'afundo com halter': 'dumbbell lunge',
  'afundo com barra': 'barbell lunge',
  'afundo': 'barbell lunge',
  'avanço com halter': 'dumbbell lunge',
  'avanço': 'barbell lunge',
  'stiff com halter': 'dumbbell romanian deadlift',
  'stiff': 'romanian deadlift',
  'levantamento terra romeno': 'romanian deadlift',
  'levantamento terra': 'deadlift',
  'terra romeno': 'romanian deadlift',
  'good morning': 'good morning',
  'glúteo 4 apoios': 'donkey kickbacks',
  'donkey kickback': 'donkey kickbacks',
  'hip thrust com halter': 'dumbbell hip thrust',
  'hip thrust': 'barbell hip thrust',
  'elevação pélvica': 'barbell hip thrust',
  'glúteo': 'barbell hip thrust',
  'ponte glúteo': 'barbell hip thrust',
  'panturrilha sentada': 'seated calf raise',
  'panturrilha sentado': 'seated calf raise',
  'panturrilha na máquina': 'seated calf raise',
  'panturrilha no leg press': 'donkey calf raises',
  'panturrilha em pé': 'standing calf raises',
  'elevação de panturrilha sentado': 'seated calf raise',
  'elevação de panturrilha': 'standing calf raises',
  'panturrilha': 'standing calf raises',
  'extensão de quadril': 'hip extension',
  'abdutor': 'hip abduction',

  // ── COSTAS ─────────────────────────────────────────────────────────────────
  'remada curvada com halter': 'dumbbell bent over row',
  'remada curvada': 'bent over barbell row',
  'remada cavalinho': 't-bar row',
  'remada serrote': 'one-arm dumbbell row',
  'remada unilateral': 'one-arm dumbbell row',
  'remada baixa no cabo': 'seated cable row',
  'remada baixa': 'seated cable row',
  'remada alta com halter': 'dumbbell upright row',
  'remada alta': 'upright barbell row',
  'puxada triangulo': 'close-grip front lat pulldown',
  'puxada supinada': 'reverse grip lat pulldown',
  'puxada frontal': 'wide-grip lat pulldown',
  'puxada aberta': 'wide-grip lat pulldown',
  'pulldown triângulo': 'close-grip front lat pulldown',
  'pulldown': 'wide-grip lat pulldown',
  'barra fixa supinada': 'close-grip front lat pulldown',
  'barra fixa': 'pullups',
  'chin up': 'close-grip front lat pulldown',
  'hiperextensão': 'hyperextensions',
  'encolhimento com halter': 'dumbbell shrug',
  'encolhimento': 'barbell shrug',

  // ── OMBRO ──────────────────────────────────────────────────────────────────
  'desenvolvimento arnold': 'arnold dumbbell press',   // mais específico — antes de 'desenvolvimento'
  'arnold press': 'arnold dumbbell press',
  'arnold': 'arnold dumbbell press',
  'desenvolvimento com halter': 'seated dumbbell press',
  'desenvolvimento militar': 'barbell shoulder press',
  'desenvolvimento': 'barbell shoulder press',
  'press militar': 'barbell shoulder press',
  'elevação lateral com cabo': 'cable seated lateral raise',
  'elevação lateral': 'side lateral raise',
  'elevação frontal com cabo': 'cable front raise',
  'elevação frontal': 'dumbbell front raise',
  'face pull': 'face pull',
  'rotação externa': 'dumbbell external rotation',

  // ── BÍCEPS ─────────────────────────────────────────────────────────────────
  'rosca scott com halter': 'dumbbell preacher curl',
  'rosca scott': 'ez bar preacher curl',
  'rosca predicador': 'ez bar preacher curl',
  'rosca direta com halter': 'alternate dumbbell curl',
  'rosca direta no cabo': 'cable curl',
  'rosca direta': 'barbell curl',
  'rosca alternada': 'alternate dumbbell curl',
  'rosca martelo no cabo': 'cable hammer curls - rope attachment',
  'rosca martelo': 'hammer curls',
  'rosca concentrada': 'concentration curls',
  'rosca no cabo': 'cable curl',
  'rosca inversa': 'barbell reverse curl',
  'rosca 21': 'barbell curl',

  // ── TRÍCEPS ────────────────────────────────────────────────────────────────
  'tríceps polia alta com corda': 'triceps pushdown - rope attachment',
  'triceps polia alta com corda': 'triceps pushdown - rope attachment',
  'polia alta com corda': 'triceps pushdown - rope attachment',
  'tríceps pulley corda': 'triceps pushdown - rope attachment',
  'triceps pulley corda': 'triceps pushdown - rope attachment',
  'tríceps corda': 'triceps pushdown - rope attachment',
  'triceps corda': 'triceps pushdown - rope attachment',
  'tríceps polia': 'triceps pushdown',
  'triceps polia': 'triceps pushdown',
  'tríceps pulley': 'triceps pushdown',
  'triceps pulley': 'triceps pushdown',
  'tríceps testa': 'ez-bar skullcrusher',
  'triceps testa': 'ez-bar skullcrusher',
  'tríceps francês': 'ez-bar skullcrusher',
  'triceps frances': 'ez-bar skullcrusher',
  'tríceps coice': 'dumbbell kickback',
  'triceps coice': 'dumbbell kickback',
  'extensão de tríceps': 'triceps extension',
  'extensão triceps': 'triceps extension',
  'paralela com peso': 'parallel bar dip',
  'paralelas com peso': 'parallel bar dip',
  'paralelas': 'parallel bar dip',
  'paralela': 'parallel bar dip',
  'mergulho': 'dips - triceps version',
  'dips': 'dips - triceps version',

  // ── CORE ───────────────────────────────────────────────────────────────────
  'elevação de pernas': 'leg raises',
  'elevação de pernas suspenso': 'hanging leg raise',
  'abdominal remador': 'cable crunch',
  'abdominal no cabo': 'cable crunch',
  'russian twist': 'russian twist',
  'prancha lateral': 'side plank',
  'prancha': 'plank',
  'crunch': 'crunches',
  'abdominal': 'crunches',
  'oblíquo': 'side bend',
}

function translateExercise(name) {
  const lower = name.toLowerCase().trim()
  // Longest-match-first: encontra a chave mais específica que está contida no nome
  let bestKey = ''
  let bestEn = lower
  for (const [pt, en] of Object.entries(PT_EN)) {
    if (lower.includes(pt) && pt.length > bestKey.length) {
      bestKey = pt
      bestEn = en
    }
  }
  return bestEn
}

// Cache do free-exercise-db (carregado uma vez)
let exerciseDbCache = null
let exerciseDbLoading = false
const EXERCISE_DB_URL = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/dist/exercises.json'
const EXERCISE_IMG_BASE = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises'

async function getExerciseDb() {
  if (exerciseDbCache) return exerciseDbCache
  if (exerciseDbLoading) {
    // Espera carregar
    await new Promise(resolve => setTimeout(resolve, 3000))
    return exerciseDbCache
  }
  exerciseDbLoading = true
  try {
    const r = await fetch(EXERCISE_DB_URL, { headers: { 'User-Agent': 'LevelFit/1.0' } })
    if (!r.ok) throw new Error('fetch failed')
    exerciseDbCache = await r.json()
    console.log(`[ExerciseDB] Loaded ${exerciseDbCache.length} exercises`)
  } catch (e) {
    console.error('[ExerciseDB] Failed to load:', e.message)
    exerciseDbCache = []
  }
  exerciseDbLoading = false
  return exerciseDbCache
}

function findExercise(db, term, preferDumbbell = false) {
  if (!db?.length || !term) return null
  const t = term.toLowerCase().trim()
  const words = t.split(/\s+/).filter(w => w.length > 2)

  const withImages = (e) => e.images?.length > 0
  const isDumbbell = (e) => e.name.toLowerCase().includes('dumbbell')

  // helper: between candidates prefer dumbbell if requested
  const pick = (candidates) => {
    if (!candidates.length) return null
    if (preferDumbbell) return candidates.find(isDumbbell) || candidates[0]
    return candidates[0]
  }

  // 1. Exact match
  let pool = db.filter(e => e.name.toLowerCase() === t && withImages(e))
  let ex = pick(pool)
  if (ex) return ex

  // 2. All significant words present
  if (words.length > 1) {
    pool = db.filter(e => withImages(e) && words.every(w => e.name.toLowerCase().includes(w)))
    ex = pick(pool)
    if (ex) return ex
  }

  // 3. Starts with full term
  pool = db.filter(e => withImages(e) && e.name.toLowerCase().startsWith(t))
  ex = pick(pool)
  if (ex) return ex

  // 4. DB name contains full term
  pool = db.filter(e => withImages(e) && e.name.toLowerCase().includes(t))
  ex = pick(pool)
  if (ex) return ex

  // 5. First N significant words (3 when 4+ words to avoid loose false positives)
  const matchCount = words.length >= 4 ? 3 : 2
  if (words.length >= matchCount) {
    const matchWords = words.slice(0, matchCount)
    pool = db.filter(e => {
      const en = e.name.toLowerCase()
      return withImages(e) && matchWords.every(w => en.includes(w))
    })
    ex = pick(pool)
    if (ex) return ex
  }

  // 5b. First two words fallback (only when term has <= 3 words)
  if (words.length === 3 && matchCount === 2) {
    pool = db.filter(e => {
      const en = e.name.toLowerCase()
      return withImages(e) && en.includes(words[0]) && en.includes(words[1])
    })
    ex = pick(pool)
    if (ex) return ex
  }

  return null
}

// GET /api/anamnese/exercise-image?name=...
router.get('/exercise-image', async (req, res) => {
  const name = (req.query.name || '').trim()
  if (!name) return res.json({ url: null })

  try {
    const db = await getExerciseDb()
    const lower = name.toLowerCase()
    const hasDumbbell = lower.includes('halter')
    const englishTerm = translateExercise(name)
    const englishHasDumbbell = englishTerm.includes('dumbbell')

    let exercise = null

    // Se o nome tem "halter" mas a tradução não trouxe "dumbbell",
    // strip "com halteres/halter" e busca com prefixo dumbbell
    if (hasDumbbell && !englishHasDumbbell) {
      const base = englishTerm.replace(/\bwith\b.*/, '').trim()
      exercise = findExercise(db, `dumbbell ${base}`)
      if (!exercise) exercise = findExercise(db, base, true) // preferDumbbell=true
    }

    if (!exercise) exercise = findExercise(db, englishTerm)
    if (!exercise) exercise = findExercise(db, name)

    if (!exercise || !exercise.images?.length) {
      console.log(`[ExerciseDB] NOT FOUND: "${name}" → "${englishTerm}"`)
      return res.json({ url: null })
    }
    console.log(`[ExerciseDB] FOUND: "${name}" → "${englishTerm}" → "${exercise.name}"`)


    const urls = exercise.images.map(imgPath => `${EXERCISE_IMG_BASE}/${imgPath}`)
    res.json({ url: urls[0], urls })
  } catch (e) {
    console.error('exercise-image error:', e.message)
    res.json({ url: null })
  }
})

module.exports = router
module.exports.buildPrompt = buildPrompt
