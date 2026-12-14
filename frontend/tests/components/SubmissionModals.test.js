import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import PdfViewerModal from '~/components/common/PdfViewerModal.vue'
import SubmissionUploadModal from '~/components/student/SubmissionUploadModal.vue'
import SubmissionResultModal from '~/components/student/SubmissionResultModal.vue'

describe('Student coursework submission modals', () => {
  describe('SubmissionUploadModal', () => {
    const futureAssignment = {
      id: 'a-1',
      title: 'Database Schema Design',
      courseCode: 'IT202',
      dueDate: '2099-12-31T23:59:00Z',
      status: 'pending',
    }

    it('renders nothing when closed and opens with assignment metadata when assignment prop is set', () => {
      const closed = mount(SubmissionUploadModal, {
        props: { assignment: null },
      })
      expect(closed.find('[role="dialog"]').exists()).toBe(false)

      const open = mount(SubmissionUploadModal, {
        props: { assignment: futureAssignment, initialNote: 'Draft v1' },
      })
      expect(open.find('[role="dialog"]').exists()).toBe(true)
      expect(open.find('#sub-up-title').text()).toBe('Submit assignment')
      expect(open.text()).toContain('Database Schema Design')
      expect(open.text()).toContain('IT202')
      expect(open.find('.sub-up-late-tag').exists()).toBe(false)
      expect(open.find('#student-submission-note').element.value).toBe('Draft v1')
    })

    it('switches to Resubmit copy for needs-revision assignments and displays past-due warning when overdue', () => {
      const wrapper = mount(SubmissionUploadModal, {
        props: {
          assignment: {
            ...futureAssignment,
            dueDate: '2020-01-01T00:00:00Z',
            status: 'needs-revision',
          },
        },
      })

      expect(wrapper.find('.sub-up-eyebrow').text()).toBe('Revision Upload')
      expect(wrapper.find('#sub-up-title').text()).toBe('Resubmit assignment')
      expect(wrapper.find('.sub-up-late-tag').text()).toContain('Past due · Will be marked Late')
      expect(wrapper.find('.sub-up-btn--primary').text()).toBe('Resubmit assignment')
    })

    it('previews dropped valid and invalid files, allows removing the file, and emits trimmed submission payload', async () => {
      const wrapper = mount(SubmissionUploadModal, {
        props: { assignment: futureAssignment },
      })

      const dropzone = wrapper.find('#student-upload-dropzone')

      // Drop an unsupported .exe file -> shows inline warning badge
      const badFile = new File(['binary'], 'installer.exe', { type: 'application/octet-stream' })
      await dropzone.trigger('drop', { dataTransfer: { files: [badFile] } })
      expect(dropzone.classes()).toContain('has-warning')
      expect(wrapper.text()).toContain('installer.exe')
      expect(wrapper.text()).toContain('UNSUPPORTED FILE FORMAT')

      // Remove selected file
      await wrapper.find('.sub-up-clear-btn').trigger('click')
      expect(wrapper.find('.sub-up-file-name').exists()).toBe(false)

      // Drop a valid PDF file
      const pdfFile = new File(['%PDF-1.4 sample content'], 'schema-3nf.pdf', { type: 'application/pdf' })
      await dropzone.trigger('drop', { dataTransfer: { files: [pdfFile] } })
      expect(dropzone.classes()).toContain('has-file')
      expect(wrapper.find('.sub-up-file-name').text()).toBe('schema-3nf.pdf')

      await wrapper.find('#student-submission-note').setValue('  All tables normalized to 3NF  ')
      await wrapper.find('.sub-up-btn--primary').trigger('click')

      expect(wrapper.emitted('submit')).toHaveLength(1)
      expect(wrapper.emitted('submit')[0][0]).toEqual({
        file: pdfFile,
        note: 'All tables normalized to 3NF',
      })
    })

    it('emits close on Cancel/close click, but blocks closing while submitting is true', async () => {
      const wrapper = mount(SubmissionUploadModal, {
        props: { assignment: futureAssignment, submitting: true },
      })

      expect(wrapper.find('.sub-up-btn--primary').text()).toBe('Submitting...')
      await wrapper.find('.sub-up-backdrop').trigger('click')
      expect(wrapper.emitted('close')).toBeUndefined()

      await wrapper.setProps({ submitting: false })
      await wrapper.find('.sub-up-btn--secondary').trigger('click')
      expect(wrapper.emitted('close')).toHaveLength(1)
    })
  })

  describe('SubmissionResultModal', () => {
    it('renders a complete submission receipt on success and emits view-submissions or close', async () => {
      const wrapper = mount(SubmissionResultModal, {
        props: {
          result: {
            outcome: 'success',
            ok: true,
            isLate: false,
            codeLabel: 'SUBMITTED ON TIME',
            title: 'Submission Successful',
            message: 'Your coursework has been recorded.',
            receipt: {
              assignmentTitle: 'Database Schema Design',
              courseLabel: 'IT202 · Database Systems',
              fileName: 'schema-3nf.pdf',
              fileSize: '420 KB',
              submittedAt: '2026-10-12T14:30:00Z',
              statusLabel: 'Submitted On Time',
              note: 'Verified foreign keys',
            },
          },
          hideViewSubmissions: false,
        },
      })

      expect(wrapper.find('.sub-res-modal').classes()).toContain('is-success')
      expect(wrapper.text()).toContain('SUBMITTED ON TIME')
      expect(wrapper.text()).toContain('Database Schema Design')
      expect(wrapper.text()).toContain('schema-3nf.pdf')
      expect(wrapper.text()).toContain('Verified foreign keys')

      const viewBtn = wrapper.findAll('button').find((b) => b.text().includes('View in My Submissions'))
      expect(viewBtn).toBeTruthy()
      await viewBtn.trigger('click')
      expect(wrapper.emitted('view-submissions')).toHaveLength(1)

      await wrapper.setProps({ hideViewSubmissions: true })
      expect(wrapper.findAll('button').some((b) => b.text().includes('View in My Submissions'))).toBe(false)

      await wrapper.find('[data-primary-action]').trigger('click')
      expect(wrapper.emitted('close')).toHaveLength(1)
    })

    it('renders denied alert details, emits retry when canRetry is true, and hides Try Again when non-retryable', async () => {
      const wrapper = mount(SubmissionResultModal, {
        props: {
          result: {
            outcome: 'denied',
            ok: false,
            code: 'INVALID_FORMAT',
            codeLabel: 'UNSUPPORTED FILE FORMAT',
            title: 'Submission Denied',
            message: '"installer.exe" (.exe) is not an accepted file type.',
            guidance: 'Convert or archive your work as PDF, DOC, DOCX, PPT, PPTX, JPG, PNG, or ZIP.',
            canRetry: true,
            assignmentTitle: 'Database Schema Design',
            courseCode: 'IT202',
            fileName: 'installer.exe',
            fileSize: '4 KB',
          },
        },
      })

      expect(wrapper.find('.sub-res-modal').classes()).toContain('is-denied')
      expect(wrapper.find('.is-denied-card[role="alert"]').exists()).toBe(true)
      expect(wrapper.text()).toContain('How to fix this')
      expect(wrapper.text()).toContain('installer.exe')

      const retryBtn = wrapper.find('[data-primary-action]')
      expect(retryBtn.text()).toContain('Try Again')
      await retryBtn.trigger('click')
      expect(wrapper.emitted('retry')).toHaveLength(1)

      // Non-retryable denial (e.g. ALREADY_GRADED) shows only Close
      await wrapper.setProps({
        result: {
          outcome: 'denied',
          ok: false,
          code: 'ALREADY_GRADED',
          codeLabel: 'GRADED & LOCKED',
          title: 'Submission Denied',
          message: 'Already graded.',
          guidance: 'Contact instructor.',
          canRetry: false,
        },
      })
      expect(wrapper.text()).not.toContain('Try Again')
      await wrapper.find('[data-primary-action]').trigger('click')
      expect(wrapper.emitted('close')).toHaveLength(1)
    })
  })

  describe('PdfViewerModal (actual PDF, DOCX, and DOC document preview)', () => {
    it('fetches /preview and renders sanitized Word (.docx / .doc) HTML content inside the paper viewer', async () => {
      globalThis.$fetch = vi.fn(async (url) => {
        if (url === '/api/assignments/7/submissions/99/preview') {
          return {
            kind: 'docx',
            fileName: 'Normalization_Report.docx',
            fileSize: '48 KB',
            pages: 3,
            html: '<h1 class="doc-h1">Normalization Analysis</h1><p class="doc-p">All tables satisfy <strong>3NF</strong>.</p><script>window.__xss=1</script>',
          }
        }
        throw new Error(`Unexpected URL: ${url}`)
      })

      const wrapper = mount(PdfViewerModal, {
        props: {
          open: true,
          assignmentId: 7,
          submissionId: 99,
          filePath: 'uploads/submissions/uuid.docx',
          fileName: 'Normalization_Report.docx',
          studentName: 'Mia Santos',
          courseCode: 'IT202',
        },
      })

      await flushPromises()

      expect(globalThis.$fetch).toHaveBeenCalledWith(
        '/api/assignments/7/submissions/99/preview',
        expect.anything()
      )
      const paper = wrapper.find('.tl-doc-paper')
      expect(paper.exists()).toBe(true)
      expect(paper.text()).toContain('Normalization Analysis')
      expect(paper.text()).toContain('All tables satisfy 3NF.')
      expect(wrapper.html()).not.toContain('<script>')
      expect(wrapper.text()).toContain('DOCX')
      expect(wrapper.text()).toContain('3 pages')
    })

    it('streams real uploaded PDF blobs into the iframe viewer when preview kind is pdf', async () => {
      if (!URL.createObjectURL) {
        URL.createObjectURL = vi.fn(() => 'blob:http://localhost:3000/real-pdf')
      } else {
        vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:http://localhost:3000/real-pdf')
      }
      if (!URL.revokeObjectURL) {
        URL.revokeObjectURL = vi.fn()
      } else {
        vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
      }

      globalThis.$fetch = vi.fn(async (url) => {
        if (url === '/api/assignments/7/submissions/105/preview') {
          return {
            kind: 'pdf',
            fileName: 'ERD_Submission.pdf',
            fileSize: '310 KB',
            pages: 2,
          }
        }
        if (url === '/api/assignments/7/submissions/105/download?inline=1') {
          return new Blob(['%PDF-1.4 real student pdf'], { type: 'application/pdf' })
        }
        throw new Error(`Unexpected URL: ${url}`)
      })

      const wrapper = mount(PdfViewerModal, {
        props: {
          open: true,
          assignmentId: 7,
          submissionId: 105,
          filePath: 'uploads/submissions/uuid.pdf',
          fileName: 'ERD_Submission.pdf',
          studentName: 'Mia Santos',
        },
      })

      await flushPromises()

      const iframe = wrapper.find('iframe.tl-pdf-frame')
      expect(iframe.exists()).toBe(true)
      expect(iframe.attributes('src')).toBe('blob:http://localhost:3000/real-pdf')
      expect(wrapper.find('.tl-doc-legacy-banner').exists()).toBe(false)
    })
  })
})
