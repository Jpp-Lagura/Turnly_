import { describe, expect, it } from 'vitest'
import {
  buildAuditSummaryRows,
  buildCourseReportRows,
  buildDualTrendSeries,
  buildExportDataset,
  buildKpiSummary,
  buildOutcomeMastery,
  buildSubmissionBreakdown,
  buildTransactionMix,
  buildUserActivityRows,
  isInRange,
  scopeDataByTerm,
  submissionPercent,
} from '~/utils/admin-reports'

const sampleDataset = {
  courses: [
    { id: 'c1', code: 'IT202', name: 'Database Systems', semester: 'Fall 2026', section: 'A', facultyId: 'f1', archived: false },
    { id: 'c2', code: 'CS105', name: 'Intro to Python', semester: 'Spring 2026', section: 'B', facultyId: 'f2', archived: false },
  ],
  faculty: [{ id: 'f1', title: 'Prof.', name: 'Ada Reyes' }],
  assignments: [
    { id: 'a1', courseId: 'c1', title: 'ERD', maxPoints: 50 },
    { id: 'a2', courseId: 'c1', title: 'SQL Queries', maxPoints: 100 },
    { id: 'a3', courseId: 'c2', title: 'Loops Lab', maxPoints: 100 },
  ],
  enrollments: [
    { id: 'e1', courseId: 'c1', studentId: 's1' },
    { id: 'e2', courseId: 'c1', studentId: 's2' },
    { id: 'e3', courseId: 'c2', studentId: 's1' },
  ],
  submissions: [
    { id: 'sub1', assignmentId: 'a1', studentId: 's1', status: 'graded', score: 45, submittedAt: '2026-10-10T10:00:00' },
    { id: 'sub2', assignmentId: 'a1', studentId: 's2', status: 'late', score: null, submittedAt: '2026-10-11T10:00:00' },
    { id: 'sub3', assignmentId: 'a2', studentId: 's1', status: 'submitted', score: null, submittedAt: '2026-10-12T09:00:00' },
    { id: 'sub4', assignmentId: 'a3', studentId: 's1', status: 'graded', score: 80, submittedAt: '2026-03-10T09:00:00' },
  ],
  rubricScores: [
    { id: 'r1', submissionId: 'sub1', courseOutcome: 'CO1: Modeling', score: 18, maxScore: 20 },
    { id: 'r2', submissionId: 'sub1', courseOutcome: 'CO2: SQL', score: 27, maxScore: 30 },
    { id: 'r3', submissionId: 'sub4', courseOutcome: 'CO1: Modeling', score: 10, maxScore: 20 },
  ],
}

describe('admin-reports analytics utilities', () => {
  it('filters dates by reporting window (all, today, 7d, 30d)', () => {
    const now = new Date('2026-10-12T15:00:00')
    expect(isInRange(null, 'all', now)).toBe(true)
    expect(isInRange('invalid', '7d', now)).toBe(false)
    expect(isInRange('2026-10-12T08:00:00', 'today', now)).toBe(true)
    expect(isInRange('2026-10-11T23:00:00', 'today', now)).toBe(false)
    expect(isInRange('2026-10-07T15:00:00', '7d', now)).toBe(true)
    expect(isInRange('2026-09-01T15:00:00', '30d', now)).toBe(false)
  })

  it('normalizes submission scores to percentages and clamps bounds to 0..100', () => {
    expect(submissionPercent(null, { maxPoints: 100 })).toBeNull()
    expect(submissionPercent({ score: null }, { maxPoints: 100 })).toBeNull()
    expect(submissionPercent({ score: 45 }, { maxPoints: 50 })).toBe(90)
    expect(submissionPercent({ score: 120 }, { maxPoints: 100 })).toBe(100)
    expect(submissionPercent({ score: -10 }, { maxPoints: 100 })).toBe(0)
  })

  it('scopes courses, assignments, enrollments, submissions, and rubricScores by semester', () => {
    const fall = scopeDataByTerm(sampleDataset, 'Fall 2026')
    expect(fall.scopedCourses.map((c) => c.code)).toEqual(['IT202'])
    expect(fall.scopedAssignments.map((a) => a.id)).toEqual(['a1', 'a2'])
    expect(fall.scopedEnrollments).toHaveLength(2)
    expect(fall.scopedSubmissions.map((s) => s.id)).toEqual(['sub1', 'sub2', 'sub3'])
    expect(fall.scopedRubricScores.map((r) => r.id)).toEqual(['r1', 'r2'])
  })

  it('computes KPI cards, submission breakdown, outcome mastery, and course/user/audit report rows', () => {
    const fall = scopeDataByTerm(sampleDataset, 'Fall 2026')
    const transactions = [
      { id: 't1', userId: '10', type: 'Submission', status: 'Success', time: '2026-10-12T10:00:00', activityCount: 2 },
      { id: 't2', userId: '10', type: 'Failed sign-in', status: 'Failed', time: '2026-10-12T09:00:00', activityCount: 1 },
    ]

    const kpis = buildKpiSummary({
      ...fall,
      scopedTransactions: transactions,
      apiHealth: { ok: true, healthyEndpoints: 10, totalEndpoints: 10, latencyMs: 18 },
    })
    expect(kpis).toHaveLength(5)
    expect(kpis[0]).toMatchObject({ label: 'Submission Rate', value: '75%' }) // 3 turned in of 4 expected (2 students * 2 assignments)
    expect(kpis[1]).toMatchObject({ label: 'Average Score', value: '90.0%' }) // 45/50 = 90%
    expect(kpis[2]).toMatchObject({ label: 'On-Time Rate', value: '67%' }) // 2 on-time of 3 turned in
    expect(kpis[4]).toMatchObject({
      label: 'API Health',
      value: '100%',
      note: 'Operational (10/10 endpoints) · 18ms',
      tone: 'green',
      icon: 'api',
    })

    const degradedKpis = buildKpiSummary({
      ...fall,
      apiHealth: { ok: false, healthyEndpoints: 9, totalEndpoints: 10, latencyMs: 42 },
    })
    expect(degradedKpis[4]).toMatchObject({
      label: 'API Health',
      value: '90%',
      note: '1 endpoint degraded · 42ms',
      tone: 'amber',
    })

    const downKpis = buildKpiSummary({
      ...fall,
      apiHealth: { ok: false, healthyEndpoints: 0, totalEndpoints: 10 },
    })
    expect(downKpis[4]).toMatchObject({
      label: 'API Health',
      value: '0%',
      note: 'Backend API unreachable',
      tone: 'rose',
    })

    const breakdown = buildSubmissionBreakdown(fall.scopedSubmissions)
    expect(breakdown.find((b) => b.key === 'graded')?.count).toBe(1)
    expect(breakdown.find((b) => b.key === 'late')?.count).toBe(1)

    const mastery = buildOutcomeMastery(fall.scopedRubricScores)
    expect(mastery).toHaveLength(2)
    expect(mastery[0].pct).toBe(90)

    const mix = buildTransactionMix(transactions)
    expect(mix).toHaveLength(2)

    const trend = buildDualTrendSeries(fall.scopedSubmissions, transactions, 'This Week', new Date('2026-10-12T15:00:00'))
    expect(trend).toHaveLength(7)

    const courseRows = buildCourseReportRows({ ...fall, faculty: sampleDataset.faculty })
    expect(courseRows[0]).toMatchObject({
      code: 'IT202',
      instructor: 'Prof. Ada Reyes',
      enrolledCount: 2,
      assignmentCount: 2,
      completionPct: 75,
      avgScorePct: 90,
      pendingReviewCount: 2, // sub2 (late) + sub3 (submitted)
    })

    const userRows = buildUserActivityRows({
      users: [{ id: 10, name: 'Mia Santos', email: 'mia@school.test', role: 'student', status: 'Active' }],
      students: [{ id: 's1', userId: 10, name: 'Mia Santos' }],
      submissions: fall.scopedSubmissions,
      assignments: fall.scopedAssignments,
      transactions,
    })
    expect(userRows[0]).toMatchObject({
      name: 'Mia Santos',
      role: 'Student',
      submissionsCount: 2,
      avgScorePct: 90,
      eventsCount: 2,
      stepsCount: 3,
    })

    const auditRows = buildAuditSummaryRows(transactions)
    expect(auditRows.find((r) => r.type === 'Failed sign-in')).toMatchObject({
      total: 1,
      failedCount: 1,
      successRatePct: 0,
    })

    expect(buildExportDataset('courses', { courses: courseRows, users: userRows, audit: auditRows }).filename)
      .toBe('turnly-course-analytics-report.csv')
    expect(buildExportDataset('users', { courses: courseRows, users: userRows, audit: auditRows }).rows[0][0])
      .toBe('Mia Santos')
    expect(buildExportDataset('audit', { courses: courseRows, users: userRows, audit: auditRows }).headers)
      .toContain('Success Rate (%)')
  })
})
