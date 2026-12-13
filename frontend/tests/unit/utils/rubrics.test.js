import { describe, expect, it, vi } from 'vitest'
import {
  MIN_COURSE_OUTCOMES,
  buildStarterRubric,
  buildSubmissionRubricRows,
  computeWeightedRubricSummary,
  countDistinctOutcomes,
  distributeScoreToRubric,
  evaluateRubricEntry,
  normalizeAssignmentRubric,
  outcomeKey,
  outcomeShortTag,
  resolvePerformanceLevel,
  splitPointsAcrossCriteria,
  sumRubricMax,
  syncSubmissionFeedback,
  syncSubmissionRubricScores,
  validateRubric,
} from '~/utils/rubrics'

describe('rubrics utilities', () => {
  describe('course outcome keys and tags', () => {
    it('normalizes CO prefixes regardless of whitespace or case', () => {
      expect(outcomeKey('co 1: Core Concepts')).toBe('CO1')
      expect(outcomeKey('CO2: Technical Implementation')).toBe('CO2')
      expect(outcomeKey('Custom Outcome')).toBe('custom outcome')
      expect(outcomeKey('')).toBe('')
    })

    it('truncates long non-CO outcome tags while keeping CO tags short', () => {
      expect(outcomeShortTag('co 3: Documentation')).toBe('CO3')
      expect(outcomeShortTag('Ethics')).toBe('Ethics')
      expect(outcomeShortTag('Critical Systems Thinking & Design')).toBe('Critical Syste…')
      expect(outcomeShortTag(null)).toBe('CO')
    })
  })

  describe('starter rubric and normalization', () => {
    it('splits 100 points into 40/30/30 and distributes remainders onto the first criterion', () => {
      expect(splitPointsAcrossCriteria(100, 3)).toEqual([40, 30, 30])
      expect(splitPointsAcrossCriteria(50, 3)).toEqual([18, 16, 16])
      expect(splitPointsAcrossCriteria(0, 4)).toEqual([25, 25, 25, 25])
    })

    it('builds a valid 3-outcome starter rubric summing to totalPoints', () => {
      const rubric = buildStarterRubric(120)
      expect(rubric).toHaveLength(3)
      expect(sumRubricMax(rubric)).toBe(120)
      expect(validateRubric(rubric).valid).toBe(true)
    })

    it('normalizes an assignment rubric or generates a starter rubric when absent', () => {
      const custom = normalizeAssignmentRubric({
        id: 'a9',
        rubric: [
          { courseOutcome: '  CO1 ', criterion: ' Schema ', maxScore: 0 },
          { id: 'c2', courseOutcome: 'CO2', criterion: 'Queries', max: 25 },
        ],
      })
      expect(custom).toEqual([
        { id: 'crit-a9-1', courseOutcome: 'CO1', criterion: 'Schema', description: '', maxScore: 1 },
        { id: 'c2', courseOutcome: 'CO2', criterion: 'Queries', description: '', maxScore: 25 },
      ])

      const fallback = normalizeAssignmentRubric({ id: 'a10', maxPoints: 90 })
      expect(fallback).toHaveLength(3)
      expect(fallback[0].id).toBe('crit-a10-1')
      expect(sumRubricMax(fallback)).toBe(90)
    })
  })

  describe('validateRubric', () => {
    const validCriteria = [
      { courseOutcome: 'CO1: Modeling', criterion: 'ERD', maxScore: 40 },
      { courseOutcome: 'CO2: SQL', criterion: 'Queries', maxScore: 30 },
      { courseOutcome: 'CO3: Report', criterion: 'Write-up', maxScore: 30 },
    ]

    it('accepts a rubric with >= 3 distinct course outcomes and positive max scores', () => {
      expect(validateRubric(validCriteria)).toEqual({
        valid: true,
        outcomeCount: 3,
        totalPoints: 100,
        error: '',
      })
    })

    it('rejects empty rubrics', () => {
      const res = validateRubric([])
      expect(res.valid).toBe(false)
      expect(res.error).toContain(`at least ${MIN_COURSE_OUTCOMES} distinct course outcomes`)
    })

    it('rejects missing course outcome, missing criterion title, and non-positive maxScore', () => {
      expect(validateRubric([{ ...validCriteria[0], courseOutcome: '  ' }]).error).toContain('needs a Course Outcome')
      expect(validateRubric([{ ...validCriteria[0], criterion: '' }]).error).toContain('needs a criterion title')
      expect(validateRubric([{ ...validCriteria[0], maxScore: 0 }]).error).toContain('greater than 0')
      expect(validateRubric([{ ...validCriteria[0], maxScore: -5 }]).error).toContain('greater than 0')
    })

    it('rejects rubrics where criteria reuse fewer than 3 distinct course outcomes', () => {
      const duplicateCo = [
        { courseOutcome: 'CO1: Modeling', criterion: 'Part A', maxScore: 50 },
        { courseOutcome: 'co1: Different label same CO1', criterion: 'Part B', maxScore: 25 },
        { courseOutcome: 'CO2: SQL', criterion: 'Part C', maxScore: 25 },
      ]
      expect(countDistinctOutcomes(duplicateCo)).toBe(2)
      const res = validateRubric(duplicateCo)
      expect(res.valid).toBe(false)
      expect(res.error).toContain('currently 2 of 3')
    })
  })

  describe('score distribution, row building, and evaluation', () => {
    const rubric = [
      { id: 'c1', courseOutcome: 'CO1', criterion: 'Design', maxScore: 40 },
      { id: 'c2', courseOutcome: 'CO2', criterion: 'Code', maxScore: 30 },
      { id: 'c3', courseOutcome: 'CO3', criterion: 'Docs', maxScore: 30 },
    ]

    it('distributes a scalar score proportionally and clamps out-of-bounds totals', () => {
      const rows = distributeScoreToRubric(rubric, 80)
      expect(rows.map((r) => r.score)).toEqual([32, 24, 24])

      const clampedHigh = distributeScoreToRubric(rubric, 150)
      expect(clampedHigh.map((r) => r.score)).toEqual([40, 30, 30])

      const blank = distributeScoreToRubric(rubric, '')
      expect(blank.every((r) => r.score === '')).toBe(true)
    })

    it('matches saved rubric scores by criterionId or case-insensitive criterion title, or falls back to total', () => {
      const matched = buildSubmissionRubricRows(rubric, [
        { criterionId: 'c1', score: 38 },
        { criterion: 'code', score: 27 },
      ])
      expect(matched.map((r) => r.score)).toEqual([38, 27, ''])

      const fromFallback = buildSubmissionRubricRows(rubric, [], 50)
      expect(fromFallback.map((r) => r.score)).toEqual([20, 15, 15])
    })

    it('evaluates rubric entries for completeness, range errors, and decimal totals', () => {
      expect(evaluateRubricEntry([]).valid).toBe(false)

      const partial = evaluateRubricEntry([
        { criterion: 'Design', maxScore: 40, score: 35 },
        { criterion: 'Code', maxScore: 60, score: '' },
      ])
      expect(partial).toMatchObject({ valid: false, allFilled: false, anyFilled: true, total: 35, max: 100 })
      expect(partial.error).toContain('Enter scores for all rubric criteria')

      const tooHigh = evaluateRubricEntry([{ criterion: 'Design', maxScore: 40, score: 45 }])
      expect(tooHigh.valid).toBe(false)
      expect(tooHigh.error).toBe('Score for "Design" must be between 0 and 40.')

      const negative = evaluateRubricEntry([{ criterion: 'Design', maxScore: 40, score: -1 }])
      expect(negative.valid).toBe(false)

      const complete = evaluateRubricEntry([
        { criterion: 'Design', maxScore: 40, score: 36.5 },
        { criterion: 'Code', maxScore: 60, score: 52.25 },
      ])
      expect(complete).toEqual({
        valid: true,
        allFilled: true,
        anyFilled: true,
        total: 88.75,
        max: 100,
        error: '',
      })
    })
  })

  describe('API synchronization helpers', () => {
    it('replaces existing rubricScores for the target submission only', async () => {
      const fetcher = vi.fn(async (path, opts) => {
        if (path === 'rubricScores' && !opts) {
          return [
            { id: 'rs-1', submissionId: 'sub-9' },
            { id: 'rs-2', submissionId: 'sub-other' },
          ]
        }
        return {}
      })

      await syncSubmissionRubricScores(fetcher, 'sub-9', [
        { criterionId: 'c1', courseOutcome: 'CO1', criterion: 'Design', score: 38, maxScore: 40 },
      ])

      expect(fetcher).toHaveBeenCalledWith('rubricScores/rs-1', { method: 'DELETE' })
      expect(fetcher).not.toHaveBeenCalledWith('rubricScores/rs-2', expect.anything())
      expect(fetcher).toHaveBeenCalledWith('rubricScores', {
        method: 'POST',
        body: {
          submissionId: 'sub-9',
          criterionId: 'c1',
          courseOutcome: 'CO1',
          criterion: 'Design',
          score: 38,
          maxScore: 40,
        },
      })
    })

    it('PATCHes existing submissions feedback or POSTs a new record, ignoring blank comments', async () => {
      const fetcher = vi.fn().mockResolvedValue([])

      await syncSubmissionFeedback(fetcher, { submissionId: 'sub-1', facultyId: 3, comment: '   ' })
      expect(fetcher).not.toHaveBeenCalled()

      await syncSubmissionFeedback(fetcher, { submissionId: 'sub-1', facultyId: 3, comment: 'Great modeling!' })
      expect(fetcher).toHaveBeenCalledWith(
        'feedback',
        expect.objectContaining({
          method: 'POST',
          body: expect.objectContaining({
            submissionId: 'sub-1',
            facultyId: 3,
            comment: 'Great modeling!',
            source: 'submissions',
          }),
        })
      )

      const patchFetcher = vi.fn(async (path, opts) => {
        if (path === 'feedback' && !opts) {
          return [
            { id: 'fb-1', submissionId: 'sub-1', source: 'assignments' },
            { id: 'fb-2', submissionId: 'sub-1', source: 'submissions' },
          ]
        }
        return {}
      })
      await syncSubmissionFeedback(patchFetcher, { submissionId: 'sub-1', facultyId: 3, comment: 'Updated note' })
      expect(patchFetcher).toHaveBeenCalledWith(
        'feedback/fb-2',
        expect.objectContaining({
          method: 'PATCH',
          body: expect.objectContaining({ comment: 'Updated note', facultyId: 3 }),
        })
      )
    })
  })

  describe('computeWeightedRubricSummary and resolvePerformanceLevel', () => {
    it('normalizes per-CO criterion weights to 100%, averages CO scores equally, and computes course-weight contribution', () => {
      const criteria = [
        { category: 'Database Structures', courseOutcome: 'CO 1', criterion: 'Entities & Attributes', maxScore: 30, weightPercentage: 30, score: 27 },
        { category: 'Database Structures', courseOutcome: 'CO 2', criterion: 'Keys & Relationships', maxScore: 40, weightPercentage: 40, score: 32 },
        { category: 'Database Structures', courseOutcome: 'CO 3', criterion: 'ERD Clarity', maxScore: 30, weightPercentage: 30, score: 24 },
        { category: 'Accuracy', courseOutcome: 'CO 1', criterion: 'Accuracy of Information', maxScore: 20, weightPercentage: 40, score: 10 },
        { category: 'Accuracy', courseOutcome: 'CO 2', criterion: 'Correct Application', maxScore: 20, weightPercentage: 30, score: 11 },
        { category: 'Accuracy', courseOutcome: 'CO 3', criterion: 'Completeness', maxScore: 20, weightPercentage: 30, score: 12 },
        { category: 'Presentation', courseOutcome: 'CO 3', criterion: 'Organization', maxScore: 20, weightPercentage: 50, score: 15 },
        { category: 'Presentation', courseOutcome: 'CO 3', criterion: 'Visual Design', maxScore: 20, weightPercentage: 50, score: 14 },
      ]

      const summary = computeWeightedRubricSummary(criteria, { courseWeightPercentage: 20 })

      expect(summary.studentPointsEarned).toBe(145)
      expect(summary.studentPointsMax).toBe(200)
      expect(summary.outcomeCount).toBe(3)
      expect(summary.weightedAssignmentGradePct.toFixed(1)).toBe('69.3')
      expect(summary.courseWeightEarned.toFixed(2)).toBe('13.87')
      expect(summary.courseWeightMax).toBe(20)

      expect(summary.coSummaries.map((c) => ({
        label: c.label,
        entered: c.enteredWeightSum,
        points: `${c.earnedPoints.toFixed(2)} / ${c.maxPoints.toFixed(2)}`,
        pct: c.weightedCoScorePct.toFixed(1),
      }))).toEqual([
        { label: 'CO 1', entered: 70, points: '37.00 / 50.00', pct: '67.1' },
        { label: 'CO 2', entered: 70, points: '43.00 / 60.00', pct: '69.3' },
        { label: 'CO 3', entered: 160, points: '65.00 / 90.00', pct: '71.6' },
      ])

      expect(summary.criteria[0].normalizedWeightPct.toFixed(1)).toBe('42.9')
      expect(summary.criteria[0].performance?.levelName).toBe('Excellent')
      expect(summary.criteria[1].performance?.levelName).toBe('Proficient')
      expect(summary.criteria[3].performance?.levelName).toBe('Needs Improvement')
      expect(summary.criteria[5].performance?.levelName).toBe('Developing')
      expect(resolvePerformanceLevel('', 30)).toBeNull()
    })
  })
})
