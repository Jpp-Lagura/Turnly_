import { describe, expect, it, vi } from 'vitest'
import { apiFetch } from '~/utils/api'
import { formatDate, formatTime } from '~/utils/datetime'
import { downloadBlob, toCsv } from '~/utils/download'
import { buildSubmissionPdfBlob } from '~/utils/pdf'

describe('api, datetime, download, and pdf utilities', () => {
  describe('apiFetch', () => {
    it('normalizes leading slashes and forwards options to $fetch', async () => {
      globalThis.$fetch = vi.fn().mockResolvedValue([{ id: 1 }])

      const res = await apiFetch('///users', { method: 'GET', query: { role: 'student' } })

      expect(globalThis.$fetch).toHaveBeenCalledWith('/api/users', {
        method: 'GET',
        query: { role: 'student' },
      })
      expect(res).toEqual([{ id: 1 }])
    })

    it('respects a custom runtimeConfig.public.apiBase with trailing slashes', async () => {
      const prevConfig = globalThis.useRuntimeConfig
      globalThis.useRuntimeConfig = () => ({ public: { apiBase: 'https://api.turnly.test/v1///' } })
      globalThis.$fetch = vi.fn().mockResolvedValue({ ok: true })

      try {
        await apiFetch('/submissions/42', { method: 'PATCH', body: { score: 95 } })
        expect(globalThis.$fetch).toHaveBeenCalledWith('https://api.turnly.test/v1/submissions/42', {
          method: 'PATCH',
          body: { score: 95 },
        })
      } finally {
        globalThis.useRuntimeConfig = prevConfig
      }
    })

    it('propagates rejected $fetch errors without swallowing them', async () => {
      globalThis.$fetch = vi.fn().mockRejectedValue(new Error('502 Bad Gateway'))
      await expect(apiFetch('courses')).rejects.toThrow('502 Bad Gateway')
    })
  })

  describe('formatDate and formatTime', () => {
    const sampleIso = '2026-10-13T18:05:00Z' // 2:05 PM EDT (UTC-4) / 18:05 UTC

    it('formats dates across all supported presets and timezones', () => {
      expect(formatDate(sampleIso, 'mdy-short', 'UTC')).toBe('Oct 13, 2026')
      expect(formatDate(sampleIso, 'dmy-short', 'UTC')).toBe('13 Oct 2026')
      expect(formatDate(sampleIso, 'mdy', 'UTC')).toBe('10/13/2026')
      expect(formatDate(sampleIso, 'iso', 'UTC')).toBe('2026-10-13')
    })

    it('shifts calendar date across timezone boundaries accurately', () => {
      const lateUtc = '2026-10-14T02:30:00Z' // Still Oct 13 in America/New_York
      expect(formatDate(lateUtc, 'iso', 'UTC')).toBe('2026-10-14')
      expect(formatDate(lateUtc, 'iso', 'America/New_York')).toBe('2026-10-13')
    })

    it('formats times in 12-hour and 24-hour modes', () => {
      expect(formatTime(sampleIso, '24h', 'UTC')).toBe('18:05')
      expect(formatTime(sampleIso, '12h', 'America/New_York')).toMatch(/2:05\s*PM/)
    })

    it('returns an empty string for invalid date inputs', () => {
      expect(formatDate('not-a-date')).toBe('')
      expect(formatTime('invalid')).toBe('')
      expect(formatDate(undefined)).toBe('')
    })
  })

  describe('toCsv and downloadBlob', () => {
    it('quotes every cell, escapes embedded double quotes, and coerces nullish values', () => {
      const csv = toCsv([
        ['Student', 'Comment', 'Score'],
        ['Mia "Mimi" Santos', 'Needs comma, and newline', null],
        ['Leo Cruz', undefined, 94],
      ])

      expect(csv).toBe(
        [
          '"Student","Comment","Score"',
          '"Mia ""Mimi"" Santos","Needs comma, and newline",""',
          '"Leo Cruz","","94"',
        ].join('\n')
      )
    })

    it('creates an object URL, clicks a temporary download anchor, removes it, and revokes the URL', () => {
      const createUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:turnly-test-1')
      const revokeUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
      const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

      downloadBlob('col1,col2\n1,2', 'grades.csv', 'text/csv;charset=utf-8')

      expect(createUrlSpy).toHaveBeenCalledTimes(1)
      const passedBlob = createUrlSpy.mock.calls[0][0]
      expect(passedBlob).toBeInstanceOf(Blob)
      expect(passedBlob.type).toBe('text/csv;charset=utf-8')
      expect(clickSpy).toHaveBeenCalledTimes(1)
      expect(revokeUrlSpy).toHaveBeenCalledWith('blob:turnly-test-1')
      expect(document.querySelectorAll('a[download="grades.csv"]').length).toBe(0)
    })
  })

  describe('buildSubmissionPdfBlob', () => {
    async function readBlobText(blob) {
      if (typeof blob.text === 'function') return blob.text()
      return new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result))
        reader.onerror = reject
        reader.readAsText(blob)
      })
    }

    it('generates a valid PDF 1.4 blob containing escaped metadata and student note', async () => {
      const blob = buildSubmissionPdfBlob({
        title: 'Database Schema (Final)',
        studentName: 'Mia Santos',
        courseCode: 'IT202',
        submittedAt: 'Oct 10, 2026',
        fileName: 'schema.pdf',
        size: '1.2 MB',
        pages: 2,
        note: 'Normalized to 3NF (verified)',
      })

      expect(blob).toBeInstanceOf(Blob)
      expect(blob.type).toBe('application/pdf')

      const raw = await readBlobText(blob)
      expect(raw.startsWith('%PDF-1.4\n')).toBe(true)
      expect(raw).toContain('/Count 2')
      expect(raw).toContain('Database Schema \\(Final\\)')
      expect(raw).toContain('Page 1 of 2')
      expect(raw).toContain('Page 2 of 2')
      expect(raw).toContain('Normalized to 3NF \\(verified\\)')
      expect(raw.trimEnd().endsWith('%%EOF')).toBe(true)
    })

    it('clamps out-of-range page counts to between 1 and 12 pages', async () => {
      const zeroPages = await readBlobText(buildSubmissionPdfBlob({ pages: 0 }))
      const hugePages = await readBlobText(buildSubmissionPdfBlob({ pages: 99 }))

      expect(zeroPages).toContain('/Count 1')
      expect(hugePages).toContain('/Count 12')
    })
  })
})
