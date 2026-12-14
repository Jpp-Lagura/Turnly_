import { facultyDisplayName, toInstructorSubmissionStatus } from '~/utils/db'
import { activityUnitsOf, bucketTransactions, localDateKey, txDateOf } from '~/utils/transactions'

const TURNED_IN_STATUSES = new Set(['submitted', 'late', 'graded', 'needs-revision'])

function parseTime(iso) {
  if (!iso) return null
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? null : d
}

/**
 * Filters records containing a date string by the selected reporting window.
 */
export function isInRange(dateValue, range, now = new Date()) {
  if (!range || range === 'all') return true
  const d = parseTime(dateValue)
  if (!d) return false
  if (range === 'today') return localDateKey(d) === localDateKey(now)
  const days = range === '7d' ? 7 : 30
  return d.getTime() >= now.getTime() - days * 86_400_000
}

/**
 * Computes normalized percentage score for a graded submission.
 */
export function submissionPercent(sub, assignment) {
  if (!sub || sub.score == null) return null
  const maxPoints = Math.max(1, Number(assignment?.maxPoints ?? 100))
  return Math.min(100, Math.max(0, (Number(sub.score) / maxPoints) * 100))
}

/**
 * Resolves term-scoped courses, assignments, enrollments, and submissions.
 */
export function scopeDataByTerm(data, term = 'all') {
  const courses = Array.isArray(data.courses) ? data.courses : []
  const assignments = Array.isArray(data.assignments) ? data.assignments : []
  const enrollments = Array.isArray(data.enrollments) ? data.enrollments : []
  const submissions = Array.isArray(data.submissions) ? data.submissions : []
  const rubricScores = Array.isArray(data.rubricScores) ? data.rubricScores : []

  const scopedCourses = term === 'all'
    ? courses
    : courses.filter((c) => (c.semester || 'Fall 2026') === term)

  const courseIds = new Set(scopedCourses.map((c) => String(c.id)))
  const scopedAssignments = assignments.filter((a) => courseIds.has(String(a.courseId)))
  const assignmentIds = new Set(scopedAssignments.map((a) => String(a.id)))
  const scopedEnrollments = enrollments.filter((e) => courseIds.has(String(e.courseId)))
  const scopedSubmissions = submissions.filter((s) => assignmentIds.has(String(s.assignmentId)))
  const submissionIds = new Set(scopedSubmissions.map((s) => String(s.id)))
  const scopedRubricScores = rubricScores.filter((r) => submissionIds.has(String(r.submissionId)))

  return {
    scopedCourses,
    scopedAssignments,
    scopedEnrollments,
    scopedSubmissions,
    scopedRubricScores,
  }
}

export function buildKpiSummary({
  scopedCourses,
  scopedAssignments,
  scopedEnrollments,
  scopedSubmissions,
  apiHealth = null,
}) {
  const assignmentById = new Map(scopedAssignments.map((a) => [String(a.id), a]))
  const enrollmentCountByCourse = new Map()
  for (const e of scopedEnrollments) {
    const cid = String(e.courseId)
    enrollmentCountByCourse.set(cid, (enrollmentCountByCourse.get(cid) ?? 0) + 1)
  }

  let expectedTotal = 0
  for (const a of scopedAssignments) {
    expectedTotal += enrollmentCountByCourse.get(String(a.courseId)) ?? 0
  }

  let turnedInCount = 0
  let lateCount = 0
  let onTimeCount = 0
  let scoreSum = 0
  let gradedCount = 0

  for (const s of scopedSubmissions) {
    const status = String(s.status || '').toLowerCase()
    if (TURNED_IN_STATUSES.has(status)) {
      turnedInCount += 1
      if (status === 'late') lateCount += 1
      else onTimeCount += 1
    }
    if (status === 'graded' && s.score != null) {
      const pct = submissionPercent(s, assignmentById.get(String(s.assignmentId)))
      if (pct != null) {
        scoreSum += pct
        gradedCount += 1
      }
    }
  }

  const submissionDenom = Math.max(expectedTotal, scopedSubmissions.length)
  const submissionRate = submissionDenom > 0 ? Math.round((turnedInCount / submissionDenom) * 100) : 0
  const avgScore = gradedCount > 0 ? (scoreSum / gradedCount).toFixed(1) : '—'
  const onTimeRate = turnedInCount > 0 ? Math.round((onTimeCount / turnedInCount) * 100) : 0
  const activeCourses = scopedCourses.filter((c) => !c.archived).length

  let apiHealthRate = 100
  let apiHealthNote = 'All API endpoints operational'
  let apiHealthTone = 'green'

  if (apiHealth && typeof apiHealth === 'object') {
    const totalEndpoints = Math.max(1, Number(apiHealth.totalEndpoints) || 1)
    const healthyEndpoints = Math.max(
      0,
      Math.min(
        totalEndpoints,
        Number(apiHealth.healthyEndpoints ?? (apiHealth.ok === false ? 0 : totalEndpoints))
      )
    )
    const failedEndpoints = totalEndpoints - healthyEndpoints
    apiHealthRate = Math.round((healthyEndpoints / totalEndpoints) * 100)
    const latencyNum = Number(apiHealth.latencyMs)
    const latencySuffix =
      Number.isFinite(latencyNum) && latencyNum > 0 ? ` · ${Math.round(latencyNum)}ms` : ''

    if (failedEndpoints === 0) {
      apiHealthNote = `Operational (${healthyEndpoints}/${totalEndpoints} endpoints)${latencySuffix}`
      apiHealthTone = 'green'
    } else if (healthyEndpoints > 0) {
      apiHealthNote = `${failedEndpoints} endpoint${failedEndpoints === 1 ? '' : 's'} degraded${latencySuffix}`
      apiHealthTone = 'amber'
    } else {
      apiHealthNote = 'Backend API unreachable'
      apiHealthTone = 'rose'
    }
  }

  return [
    {
      label: 'Submission Rate',
      value: `${Math.min(100, submissionRate)}%`,
      note: `${turnedInCount} of ${submissionDenom} expected`,
      tone: 'indigo',
      icon: 'submission',
    },
    {
      label: 'Average Score',
      value: avgScore === '—' ? '—' : `${avgScore}%`,
      note: `${gradedCount} graded submission${gradedCount === 1 ? '' : 's'}`,
      tone: 'green',
      icon: 'score',
    },
    {
      label: 'On-Time Rate',
      value: turnedInCount ? `${onTimeRate}%` : '—',
      note: `${onTimeCount} on time · ${lateCount} late`,
      tone: 'blue',
      icon: 'clock',
    },
    {
      label: 'Active Courses',
      value: String(activeCourses),
      note: `${scopedEnrollments.length} total enrollments`,
      tone: 'amber',
      icon: 'courses',
    },
    {
      label: 'API Health',
      value: `${apiHealthRate}%`,
      note: apiHealthNote,
      tone: apiHealthTone,
      icon: 'api',
    },
  ]
}

export function buildSubmissionBreakdown(scopedSubmissions) {
  const counts = {
    graded: 0,
    submitted: 0,
    late: 0,
    revision: 0,
    pending: 0,
  }

  for (const s of scopedSubmissions) {
    const st = String(s.status || '').toLowerCase()
    if (st === 'graded') counts.graded += 1
    else if (st === 'submitted') counts.submitted += 1
    else if (st === 'late') counts.late += 1
    else if (st === 'needs-revision') counts.revision += 1
    else counts.pending += 1
  }

  const total = Math.max(1, scopedSubmissions.length)
  return [
    { key: 'graded', label: 'Graded', count: counts.graded, pct: Math.round((counts.graded / total) * 100), tone: 'green' },
    { key: 'submitted', label: 'Submitted (Review)', count: counts.submitted, pct: Math.round((counts.submitted / total) * 100), tone: 'indigo' },
    { key: 'late', label: 'Late', count: counts.late, pct: Math.round((counts.late / total) * 100), tone: 'amber' },
    { key: 'revision', label: 'Needs Revision', count: counts.revision, pct: Math.round((counts.revision / total) * 100), tone: 'rose' },
    { key: 'pending', label: 'Pending / Due Soon', count: counts.pending, pct: Math.round((counts.pending / total) * 100), tone: 'slate' },
  ]
}

export function buildOutcomeMastery(scopedRubricScores) {
  const byOutcome = new Map()
  for (const row of scopedRubricScores) {
    const outcome = String(row.courseOutcome || '').trim()
    if (!outcome) continue
    const entry = byOutcome.get(outcome) || { outcome, earned: 0, max: 0, evaluations: 0 }
    entry.earned += Number(row.score ?? 0)
    entry.max += Number(row.maxScore ?? 0)
    entry.evaluations += 1
    byOutcome.set(outcome, entry)
  }

  return [...byOutcome.values()]
    .map((item) => ({
      ...item,
      pct: item.max > 0 ? Math.round((item.earned / item.max) * 100) : 0,
    }))
    .sort((a, b) => b.pct - a.pct)
}

export function buildTransactionMix(scopedTransactions) {
  const byType = new Map()
  for (const tx of scopedTransactions) {
    const type = String(tx.type || 'Activity')
    byType.set(type, (byType.get(type) ?? 0) + 1)
  }
  const total = Math.max(1, scopedTransactions.length)
  return [...byType.entries()]
    .map(([type, count]) => ({
      type,
      count,
      pct: Math.round((count / total) * 100),
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6)
}

export function buildDualTrendSeries(submissions = [], transactions = [], period = 'This Week', now = new Date()) {
  const txBuckets = bucketTransactions(transactions, period, now)
  const subBuckets = bucketTransactions(
    submissions
      .filter((s) => Boolean(s.submittedAt))
      .map((s) => ({ time: s.submittedAt, activityCount: 1 })),
    period,
    now
  )

  return txBuckets.map((txB, idx) => ({
    idx,
    label: txB.label,
    transactions: txB.count,
    activities: txB.activities,
    submissions: subBuckets[idx]?.count ?? 0,
  }))
}

export function buildCourseReportRows({
  scopedCourses,
  scopedAssignments,
  scopedEnrollments,
  scopedSubmissions,
  faculty,
}) {
  const facultyById = new Map((faculty || []).map((f) => [String(f.id), f]))
  const enrolledByCourse = new Map()
  for (const e of scopedEnrollments) {
    const cid = String(e.courseId)
    enrolledByCourse.set(cid, (enrolledByCourse.get(cid) ?? 0) + 1)
  }

  const assignsByCourse = new Map()
  for (const a of scopedAssignments) {
    const cid = String(a.courseId)
    const list = assignsByCourse.get(cid) || []
    list.push(a)
    assignsByCourse.set(cid, list)
  }

  const subsByAssignment = new Map()
  for (const s of scopedSubmissions) {
    const aid = String(s.assignmentId)
    const list = subsByAssignment.get(aid) || []
    list.push(s)
    subsByAssignment.set(aid, list)
  }

  return scopedCourses.map((course) => {
    const cid = String(course.id)
    const fac = facultyById.get(String(course.facultyId))
    const instructor = facultyDisplayName(fac) || 'Unassigned'
    const enrolledCount = enrolledByCourse.get(cid) ?? 0
    const courseAssigns = assignsByCourse.get(cid) || []

    let turnedInCount = 0
    let gradedCount = 0
    let scoreSum = 0
    let pendingReviewCount = 0
    let subTotal = 0

    for (const a of courseAssigns) {
      const subs = subsByAssignment.get(String(a.id)) || []
      subTotal += subs.length
      for (const s of subs) {
        const status = String(s.status || '').toLowerCase()
        if (TURNED_IN_STATUSES.has(status)) turnedInCount += 1
        if (toInstructorSubmissionStatus(status) === 'needs-review') pendingReviewCount += 1
        if (status === 'graded' && s.score != null) {
          const pct = submissionPercent(s, a)
          if (pct != null) {
            scoreSum += pct
            gradedCount += 1
          }
        }
      }
    }

    const expectedCount = Math.max(enrolledCount * courseAssigns.length, subTotal)
    const completionPct = expectedCount > 0 ? Math.min(100, Math.round((turnedInCount / expectedCount) * 100)) : 0
    const avgScorePct = gradedCount > 0 ? Number((scoreSum / gradedCount).toFixed(1)) : null

    return {
      id: cid,
      code: course.code || 'COURSE',
      name: course.name || 'Untitled Course',
      semester: course.semester || 'Fall 2026',
      section: course.section || 'A',
      archived: Boolean(course.archived),
      instructor,
      enrolledCount,
      assignmentCount: courseAssigns.length,
      turnedInCount,
      expectedCount,
      completionPct,
      avgScorePct,
      gradedCount,
      pendingReviewCount,
    }
  })
}

export function buildUserActivityRows({ users, students, submissions, assignments, transactions }) {
  const assignmentById = new Map((assignments || []).map((a) => [String(a.id), a]))
  const studentByUserId = new Map((students || []).map((s) => [String(s.userId ?? s.id), s]))
  const subsByStudentId = new Map()
  for (const s of submissions || []) {
    const sid = String(s.studentId)
    const list = subsByStudentId.get(sid) || []
    list.push(s)
    subsByStudentId.set(sid, list)
  }

  const eventsByUserId = new Map()
  for (const tx of transactions || []) {
    const uid = tx.userId != null ? String(tx.userId) : ''
    if (!uid) continue
    const list = eventsByUserId.get(uid) || []
    list.push(tx)
    eventsByUserId.set(uid, list)
  }

  return (users || []).map((u) => {
    const uid = String(u.id)
    const student = studentByUserId.get(uid)
    const userSubs = student ? (subsByStudentId.get(String(student.id)) || []) : []
    const userEvents = eventsByUserId.get(uid) || []

    let turnedIn = 0
    let graded = 0
    let scoreSum = 0
    for (const sub of userSubs) {
      const st = String(sub.status || '').toLowerCase()
      if (TURNED_IN_STATUSES.has(st)) turnedIn += 1
      if (st === 'graded' && sub.score != null) {
        const pct = submissionPercent(sub, assignmentById.get(String(sub.assignmentId)))
        if (pct != null) {
          scoreSum += pct
          graded += 1
        }
      }
    }

    let latestMs = 0
    let latestIso = null
    for (const ev of userEvents) {
      const d = txDateOf(ev)
      if (d && d.getTime() > latestMs) {
        latestMs = d.getTime()
        latestIso = ev.time || ev.createdAt
      }
    }

    const totalSteps = userEvents.reduce((sum, ev) => sum + activityUnitsOf(ev), 0)
    const roleRaw = String(u.role || 'student').toLowerCase()
    const role = roleRaw === 'instructor' ? 'Instructor' : roleRaw === 'admin' ? 'Admin' : 'Student'

    return {
      id: uid,
      name: u.name || 'User',
      email: u.email || '',
      role,
      status: u.status || 'Active',
      submissionsCount: turnedIn,
      avgScorePct: graded > 0 ? Number((scoreSum / graded).toFixed(1)) : null,
      eventsCount: userEvents.length,
      stepsCount: totalSteps,
      lastActivity: latestIso,
    }
  })
}

export function buildAuditSummaryRows(transactions = []) {
  const byType = new Map()
  for (const tx of transactions) {
    const type = String(tx.type || 'Activity')
    const entry = byType.get(type) || {
      type,
      total: 0,
      successCount: 0,
      failedCount: 0,
      warningCount: 0,
      stepsCount: 0,
      latestTime: null,
      latestMs: 0,
    }
    entry.total += 1
    entry.stepsCount += activityUnitsOf(tx)
    const st = String(tx.status || '').toLowerCase()
    if (st === 'success' || st === 'completed') entry.successCount += 1
    else if (st === 'failed') entry.failedCount += 1
    else if (st === 'warning') entry.warningCount += 1

    const d = txDateOf(tx)
    if (d && d.getTime() > entry.latestMs) {
      entry.latestMs = d.getTime()
      entry.latestTime = tx.time || tx.createdAt
    }
    byType.set(type, entry)
  }

  return [...byType.values()]
    .map((item) => ({
      ...item,
      successRatePct: item.total > 0 ? Math.round((item.successCount / item.total) * 100) : 100,
    }))
    .sort((a, b) => b.total - a.total)
}

export function buildExportDataset(tab, { courses, users, audit }) {
  if (tab === 'users') {
    return {
      filename: 'turnly-user-analytics-report.csv',
      headers: ['Name', 'Email', 'Role', 'Status', 'Submissions', 'Average Score (%)', 'Logged Events', 'Total Steps'],
      rows: users.map((u) => [
        u.name,
        u.email,
        u.role,
        u.status,
        u.submissionsCount,
        u.avgScorePct ?? 'N/A',
        u.eventsCount,
        u.stepsCount,
      ]),
    }
  }
  if (tab === 'audit') {
    return {
      filename: 'turnly-audit-summary-report.csv',
      headers: ['Event Type', 'Total Events', 'Success', 'Failed', 'Warning', 'Success Rate (%)', 'Logged Steps'],
      rows: audit.map((a) => [
        a.type,
        a.total,
        a.successCount,
        a.failedCount,
        a.warningCount,
        a.successRatePct,
        a.stepsCount,
      ]),
    }
  }
  return {
    filename: 'turnly-course-analytics-report.csv',
    headers: ['Code', 'Course', 'Term', 'Instructor', 'Enrolled', 'Assignments', 'Submitted', 'Completion (%)', 'Average Score (%)', 'Needs Review'],
    rows: courses.map((c) => [
      c.code,
      c.name,
      `${c.semester} · Sec ${c.section}`,
      c.instructor,
      c.enrolledCount,
      c.assignmentCount,
      c.turnedInCount,
      c.completionPct,
      c.avgScorePct ?? 'N/A',
      c.pendingReviewCount,
    ]),
  }
}
