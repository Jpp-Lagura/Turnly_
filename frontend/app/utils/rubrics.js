export const MIN_COURSE_OUTCOMES = 3

export const DEFAULT_COURSE_OUTCOMES = [
  'CO1: Core Concepts & Modeling',
  'CO2: Technical Implementation',
  'CO3: Analysis & Documentation',
  'CO4: Testing & Verification',
  'CO5: Presentation & Clarity',
]

export function outcomeKey(value) {
  const raw = String(value || '').trim()
  if (!raw) return ''
  const match = raw.match(/^(CO\s*\d+)/i)
  return match ? match[1].replace(/\s+/g, '').toUpperCase() : raw.toLowerCase()
}

export function outcomeShortTag(value) {
  const raw = String(value || '').trim()
  if (!raw) return 'CO'
  const match = raw.match(/^(CO\s*\d+)/i)
  if (match) return match[1].replace(/\s+/g, '').toUpperCase()
  return raw.length > 14 ? `${raw.slice(0, 14)}…` : raw
}

export function splitPointsAcrossCriteria(totalPoints, count = 3) {
  const total = Math.max(count, Math.round(Number(totalPoints) || 100))
  if (count === 3 && total === 100) return [40, 30, 30]
  const base = Math.floor(total / count)
  const remainder = total - base * count
  return Array.from({ length: count }, (_, idx) => base + (idx === 0 ? remainder : 0))
}

export function buildStarterRubric(totalPoints = 100) {
  const weights = splitPointsAcrossCriteria(totalPoints, 3)
  return [
    {
      id: `crit-${Date.now()}-1`,
      courseOutcome: 'CO1: Core Concepts & Modeling',
      criterion: 'Accuracy & Completeness',
      description: 'Addresses core requirements and demonstrates conceptual understanding.',
      maxScore: weights[0],
    },
    {
      id: `crit-${Date.now()}-2`,
      courseOutcome: 'CO2: Technical Implementation',
      criterion: 'Methodology & Execution',
      description: 'Applies appropriate techniques, structure, and problem-solving steps.',
      maxScore: weights[1],
    },
    {
      id: `crit-${Date.now()}-3`,
      courseOutcome: 'CO3: Analysis & Documentation',
      criterion: 'Clarity & Rationale',
      description: 'Presents clear reasoning, organization, and supporting documentation.',
      maxScore: weights[2],
    },
  ]
}

export function normalizeAssignmentRubric(assignment) {
  const raw = Array.isArray(assignment?.rubric) ? assignment.rubric : []
  if (raw.length) {
    return raw.map((c, idx) => ({
      id: String(c.id || `crit-${assignment?.id || 'a'}-${idx + 1}`),
      courseOutcome: String(c.courseOutcome || `CO${idx + 1}`).trim(),
      criterion: String(c.criterion || `Criterion ${idx + 1}`).trim(),
      description: String(c.description || '').trim(),
      maxScore: Math.max(1, Number(c.maxScore ?? c.max ?? 0) || 1),
    }))
  }
  return buildStarterRubric(assignment?.maxPoints ?? assignment?.points ?? 100).map((c, idx) => ({
    ...c,
    id: `crit-${assignment?.id || 'default'}-${idx + 1}`,
  }))
}

export function countDistinctOutcomes(criteria = []) {
  const keys = new Set()
  for (const row of criteria) {
    const key = outcomeKey(row?.courseOutcome)
    if (key) keys.add(key)
  }
  return keys.size
}

export function validateRubric(criteria = []) {
  const rows = Array.isArray(criteria) ? criteria : []
  if (!rows.length) {
    return {
      valid: false,
      outcomeCount: 0,
      totalPoints: 0,
      error: `Add a rubric with at least ${MIN_COURSE_OUTCOMES} distinct course outcomes.`,
    }
  }

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i]
    if (!String(r.courseOutcome || '').trim()) {
      return {
        valid: false,
        outcomeCount: countDistinctOutcomes(rows),
        totalPoints: sumRubricMax(rows),
        error: `Criterion ${i + 1} needs a Course Outcome (e.g., CO1).`,
      }
    }
    if (!String(r.criterion || '').trim()) {
      return {
        valid: false,
        outcomeCount: countDistinctOutcomes(rows),
        totalPoints: sumRubricMax(rows),
        error: `Criterion ${i + 1} needs a criterion title.`,
      }
    }
    const max = Number(r.maxScore)
    if (!Number.isFinite(max) || max <= 0) {
      return {
        valid: false,
        outcomeCount: countDistinctOutcomes(rows),
        totalPoints: sumRubricMax(rows),
        error: `Criterion "${r.criterion}" must have max points greater than 0.`,
      }
    }
  }

  const outcomeCount = countDistinctOutcomes(rows)
  const totalPoints = sumRubricMax(rows)
  if (outcomeCount < MIN_COURSE_OUTCOMES) {
    return {
      valid: false,
      outcomeCount,
      totalPoints,
      error: `Rubric must include at least ${MIN_COURSE_OUTCOMES} distinct course outcomes (currently ${outcomeCount} of ${MIN_COURSE_OUTCOMES}).`,
    }
  }

  return { valid: true, outcomeCount, totalPoints, error: '' }
}

export function sumRubricMax(criteria = []) {
  return (Array.isArray(criteria) ? criteria : []).reduce(
    (sum, c) => sum + Math.max(0, Number(c?.maxScore ?? c?.max ?? 0) || 0),
    0
  )
}

export function distributeScoreToRubric(rubric, totalScore) {
  const totalMax = sumRubricMax(rubric)
  if (totalScore == null || totalScore === '' || !Number.isFinite(Number(totalScore)) || totalMax <= 0) {
    return rubric.map((c) => ({
      criterionId: c.id,
      courseOutcome: c.courseOutcome,
      criterion: c.criterion,
      description: c.description || '',
      maxScore: c.maxScore,
      score: '',
    }))
  }

  const target = Math.max(0, Math.min(totalMax, Number(totalScore)))
  const ratio = target / totalMax
  let remaining = target

  return rubric.map((c, idx) => {
    let val
    if (idx === rubric.length - 1) {
      val = Math.max(0, Math.min(c.maxScore, Math.round(remaining * 10) / 10))
    } else {
      val = Math.max(0, Math.min(c.maxScore, Math.round(c.maxScore * ratio)))
      remaining -= val
    }
    return {
      criterionId: c.id,
      courseOutcome: c.courseOutcome,
      criterion: c.criterion,
      description: c.description || '',
      maxScore: c.maxScore,
      score: val,
    }
  })
}

export function buildSubmissionRubricRows(rubric, savedScores = [], fallbackTotal = null) {
  const criteria = Array.isArray(rubric) ? rubric : []
  const saved = Array.isArray(savedScores) ? savedScores : []

  if (!saved.length && fallbackTotal != null && fallbackTotal !== '') {
    return distributeScoreToRubric(criteria, fallbackTotal)
  }

  return criteria.map((c) => {
    const match = saved.find(
      (s) =>
        (s.criterionId && String(s.criterionId) === String(c.id)) ||
        String(s.criterion || '').trim().toLowerCase() === String(c.criterion || '').trim().toLowerCase()
    )
    return {
      criterionId: c.id,
      courseOutcome: c.courseOutcome,
      criterion: c.criterion,
      description: c.description || '',
      maxScore: c.maxScore,
      score: match?.score != null ? Number(match.score) : '',
    }
  })
}

export function evaluateRubricEntry(rows = []) {
  if (!Array.isArray(rows) || !rows.length) {
    return { valid: false, allFilled: false, total: 0, max: 0, error: 'No rubric criteria defined.' }
  }

  let total = 0
  let max = 0
  let filledCount = 0

  for (const row of rows) {
    const rowMax = Math.max(0, Number(row.maxScore) || 0)
    max += rowMax
    if (row.score === '' || row.score == null) continue
    const num = Number(row.score)
    if (!Number.isFinite(num) || num < 0 || num > rowMax) {
      return {
        valid: false,
        allFilled: false,
        total,
        max,
        error: `Score for "${row.criterion}" must be between 0 and ${rowMax}.`,
      }
    }
    filledCount += 1
    total += num
  }

  const allFilled = filledCount === rows.length
  return {
    valid: allFilled,
    allFilled,
    anyFilled: filledCount > 0,
    total: Math.round(total * 100) / 100,
    max,
    error: allFilled ? '' : 'Enter scores for all rubric criteria before saving.',
  }
}

export async function syncSubmissionRubricScores(apiFetch, submissionId, rows = []) {
  if (submissionId == null) return
  const all = await apiFetch('rubricScores').catch(() => [])
  const existing = Array.isArray(all)
    ? all.filter((r) => String(r.submissionId) === String(submissionId))
    : []

  await Promise.all(
    existing.map((r) =>
      apiFetch(`rubricScores/${r.id}`, { method: 'DELETE' }).catch(() => {})
    )
  )

  const normalized = (Array.isArray(rows) ? rows : []).map((r) => ({
    submissionId,
    criterionId: r.criterionId ? String(r.criterionId) : undefined,
    courseOutcome: String(r.courseOutcome || '').trim(),
    criterion: String(r.criterion || '').trim(),
    score: Number(r.score) || 0,
    maxScore: Math.max(1, Number(r.maxScore) || 1),
  }))

  await Promise.all(
    normalized.map((entry) =>
      apiFetch('rubricScores', { method: 'POST', body: entry }).catch(() => {})
    )
  )
}

export async function syncSubmissionFeedback(apiFetch, { submissionId, facultyId, comment }) {
  if (submissionId == null) return
  const text = String(comment || '').trim()
  if (!text) return
  const all = await apiFetch('feedback').catch(() => [])
  const matches = Array.isArray(all)
    ? all.filter((f) => String(f.submissionId) === String(submissionId))
    : []
  const createdAt = new Date().toISOString()

  if (matches.length) {
    const preferred = matches.find((f) => f.source === 'submissions') ?? matches[0]
    await apiFetch(`feedback/${preferred.id}`, {
      method: 'PATCH',
      body: { comment: text, createdAt, ...(facultyId != null ? { facultyId } : {}) },
    }).catch(() => {})
    return
  }

  await apiFetch('feedback', {
    method: 'POST',
    body: {
      submissionId,
      facultyId: facultyId ?? null,
      comment: text,
      createdAt,
      source: 'submissions',
      revise: null,
    },
  }).catch(() => {})
}

