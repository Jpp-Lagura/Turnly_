export const MIN_COURSE_OUTCOMES = 3

export const DEFAULT_COURSE_OUTCOMES = [
  'CO1: Core Concepts & Modeling',
  'CO2: Technical Implementation',
  'CO3: Analysis & Documentation',
  'CO4: Testing & Verification',
  'CO5: Presentation & Clarity',
]

export const DEFAULT_PERFORMANCE_LEVELS = [
  {
    levelName: 'Excellent',
    minimumPercentage: 90,
    maximumPercentage: 100,
    description: 'The student demonstrates excellent understanding and meets all expectations.',
  },
  {
    levelName: 'Proficient',
    minimumPercentage: 80,
    maximumPercentage: 89.99,
    description: 'The student demonstrates good understanding and meets most expectations.',
  },
  {
    levelName: 'Developing',
    minimumPercentage: 60,
    maximumPercentage: 79.99,
    description: 'The student demonstrates basic understanding but still needs improvement.',
  },
  {
    levelName: 'Needs Improvement',
    minimumPercentage: 0,
    maximumPercentage: 59.99,
    description: 'The student demonstrates limited understanding and needs significant improvement.',
  },
]

export function formatCoDisplayLabel(value) {
  const raw = String(value || '').trim()
  if (!raw) return 'CO 1'
  const match = raw.match(/^CO\s*(\d+)/i)
  if (match) return `CO ${match[1]}`
  return outcomeShortTag(raw)
}

export function inferCriterionCategory(row) {
  const explicit = String(row?.category || '').trim()
  if (explicit) return explicit.toUpperCase()
  const rawCo = String(row?.courseOutcome || '').trim()
  const colonIdx = rawCo.indexOf(':')
  if (colonIdx !== -1) {
    const subtitle = rawCo.slice(colonIdx + 1).trim()
    if (subtitle) return subtitle.toUpperCase()
  }
  return 'ASSESSMENT CRITERION'
}

export function resolvePerformanceLevel(score, maxScore, customLevels = []) {
  if (score === '' || score == null || !Number.isFinite(Number(score))) {
    return null
  }
  const max = Math.max(0, Number(maxScore) || 0)
  const pct = max > 0 ? Math.max(0, Math.min(100, (Number(score) / max) * 100)) : 0
  const source =
    Array.isArray(customLevels) && customLevels.length
      ? customLevels
      : DEFAULT_PERFORMANCE_LEVELS

  const sorted = [...source].sort(
    (a, b) => Number(b.minimumPercentage || 0) - Number(a.minimumPercentage || 0)
  )
  const matched =
    sorted.find((lvl) => pct + 1e-6 >= Number(lvl.minimumPercentage || 0)) ||
    sorted[sorted.length - 1]

  const min = Number(matched?.minimumPercentage ?? 0)
  const maxPct = Number(matched?.maximumPercentage ?? 100)
  const rangeLabel = `${min}–${maxPct}%`
  const tone =
    pct >= 90
      ? 'excellent'
      : pct >= 80
        ? 'proficient'
        : pct >= 60
          ? 'developing'
          : 'needs-improvement'

  return {
    levelName: String(matched?.levelName || 'Scored'),
    rangeLabel,
    description: String(matched?.description || ''),
    percentage: pct,
    tone,
  }
}

export function computeWeightedRubricSummary(rows = [], options = {}) {
  const list = Array.isArray(rows) ? rows : []
  const performanceLevels = options?.performanceLevels ?? []
  const rawCourseWeight = Number(options?.courseWeightPercentage)
  const courseWeightMax =
    Number.isFinite(rawCourseWeight) && rawCourseWeight > 0 ? rawCourseWeight : 20

  const coOrder = []
  const coBuckets = new Map()

  list.forEach((row, index) => {
    const key = outcomeKey(row?.courseOutcome) || `CO${index + 1}`
    if (!coBuckets.has(key)) {
      coBuckets.set(key, {
        key,
        label: formatCoDisplayLabel(row?.courseOutcome || key),
        items: [],
      })
      coOrder.push(key)
    }
    const rawEnteredWeight = Number(row?.weightPercentage ?? row?.weight ?? row?.maxScore)
    const enteredWeight =
      Number.isFinite(rawEnteredWeight) && rawEnteredWeight > 0 ? rawEnteredWeight : 0
    coBuckets.get(key).items.push({ row, index, enteredWeight })
  })

  coOrder.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))

  const enrichedMetaByIndex = new Map()
  const coSummaries = coOrder.map((key) => {
    const bucket = coBuckets.get(key)
    const enteredWeightSum = bucket.items.reduce((s, i) => s + i.enteredWeight, 0)
    let earnedPoints = 0
    let maxPoints = 0
    let weightedCoScorePct = 0

    for (const item of bucket.items) {
      const max = Math.max(0, Number(item.row?.maxScore) || 0)
      const hasScore =
        item.row?.score !== '' &&
        item.row?.score != null &&
        Number.isFinite(Number(item.row.score))
      const earned = hasScore ? Math.max(0, Number(item.row.score)) : 0
      const criterionPct = max > 0 ? (earned / max) * 100 : 0
      const normalizedWeightPct =
        enteredWeightSum > 0
          ? (item.enteredWeight / enteredWeightSum) * 100
          : 100 / Math.max(1, bucket.items.length)

      earnedPoints += earned
      maxPoints += max
      weightedCoScorePct += criterionPct * (normalizedWeightPct / 100)

      enrichedMetaByIndex.set(item.index, {
        categoryLabel: inferCriterionCategory(item.row),
        coLabel: bucket.label,
        enteredWeight: item.enteredWeight,
        normalizedWeightPct,
        criterionPct,
        performance: resolvePerformanceLevel(item.row?.score, max, performanceLevels),
      })
    }

    return {
      key,
      label: bucket.label,
      enteredWeightSum,
      earnedPoints,
      maxPoints,
      weightedCoScorePct,
    }
  })

  const criteria = list.map((row, index) => ({
    ...row,
    ...(enrichedMetaByIndex.get(index) || {
      categoryLabel: inferCriterionCategory(row),
      coLabel: formatCoDisplayLabel(row?.courseOutcome),
      enteredWeight: Number(row?.weightPercentage ?? row?.maxScore) || 0,
      normalizedWeightPct: 100,
      criterionPct: 0,
      performance: null,
    }),
  }))

  const studentPointsEarned = coSummaries.reduce((s, c) => s + c.earnedPoints, 0)
  const studentPointsMax = coSummaries.reduce((s, c) => s + c.maxPoints, 0)
  const outcomeCount = coSummaries.length
  const weightedAssignmentGradePct =
    outcomeCount > 0
      ? coSummaries.reduce((s, c) => s + c.weightedCoScorePct, 0) / outcomeCount
      : 0
  const courseWeightEarned = (weightedAssignmentGradePct / 100) * courseWeightMax

  return {
    criteria,
    coSummaries,
    studentPointsEarned,
    studentPointsMax,
    outcomeCount,
    weightedAssignmentGradePct,
    courseWeightEarned,
    courseWeightMax,
  }
}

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
      ...(c.category && String(c.category).trim()
        ? { category: String(c.category).trim() }
        : {}),
      ...(c.weightPercentage != null && Number.isFinite(Number(c.weightPercentage))
        ? { weightPercentage: Number(c.weightPercentage) }
        : {}),
      ...(c.rubricId != null ? { rubricId: c.rubricId } : {}),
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
      ...(c.category ? { category: c.category } : {}),
      ...(c.weightPercentage != null ? { weightPercentage: c.weightPercentage } : {}),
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
      ...(c.category ? { category: c.category } : {}),
      ...(c.weightPercentage != null ? { weightPercentage: c.weightPercentage } : {}),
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
      ...(c.category ? { category: c.category } : {}),
      ...(c.weightPercentage != null ? { weightPercentage: c.weightPercentage } : {}),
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

