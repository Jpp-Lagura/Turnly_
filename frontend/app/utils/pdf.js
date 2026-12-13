function toPdfText(str) {
  return String(str ?? '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u00B7/g, '|')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
}

function wrapLine(text, maxChars = 78) {
  const words = String(text || '').split(/\s+/).filter(Boolean)
  const lines = []
  let current = ''
  for (const word of words) {
    if (!current) {
      current = word
    } else if (current.length + 1 + word.length <= maxChars) {
      current += ` ${word}`
    } else {
      lines.push(current)
      current = word
    }
  }
  if (current) lines.push(current)
  return lines.length ? lines : ['']
}

function buildPageStream(lines, pageNum, totalPages, headerTitle) {
  const ops = []
  // Top rule
  ops.push('0.90 0.91 0.94 rg 54 742 504 1 re f')
  ops.push('0.48 0.50 0.58 rg BT /F1 9 Tf 54 752 Td (' + toPdfText(headerTitle) + ') Tj ET')

  let y = 710
  for (const line of lines) {
    if (y < 76) break
    if (line.type === 'h1') {
      ops.push(`0.06 0.07 0.13 rg BT /F2 18 Tf 54 ${y} Td (${toPdfText(line.text)}) Tj ET`)
      y -= 26
    } else if (line.type === 'h2') {
      y -= 6
      ops.push(`0.06 0.07 0.13 rg BT /F2 12 Tf 54 ${y} Td (${toPdfText(line.text)}) Tj ET`)
      y -= 18
    } else if (line.type === 'meta') {
      ops.push(`0.42 0.45 0.53 rg BT /F1 10 Tf 54 ${y} Td (${toPdfText(line.text)}) Tj ET`)
      y -= 15
    } else if (line.type === 'box') {
      ops.push(`0.95 0.96 0.99 rg 54 ${y - 24} 504 34 re f`)
      ops.push(`0.85 0.87 0.94 RG 1 w 54 ${y - 24} 504 34 re S`)
      ops.push(`0.10 0.12 0.20 rg BT /F1 10 Tf 64 ${y - 11} Td (${toPdfText(line.text)}) Tj ET`)
      y -= 48
    } else if (line.type === 'spacer') {
      y -= 10
    } else {
      ops.push(`0.20 0.23 0.30 rg BT /F1 10.5 Tf 54 ${y} Td (${toPdfText(line.text)}) Tj ET`)
      y -= 15
    }
  }

  // Footer
  ops.push('0.90 0.91 0.94 rg 54 54 504 1 re f')
  ops.push(
    `0.48 0.50 0.58 rg BT /F1 9 Tf 54 38 Td (Page ${pageNum} of ${totalPages}) Tj ET`
  )
  return ops.join('\n')
}

export function buildSubmissionPdfBlob({
  title = 'Assignment Submission',
  studentName = 'Student',
  courseCode = '',
  submittedAt = '',
  fileName = 'submission.pdf',
  size = '',
  pages = 1,
  note = ''
} = {}) {
  const totalPages = Math.max(1, Math.min(12, Number(pages) || 1))
  const headerTitle = `${courseCode ? `${courseCode} | ` : ''}${fileName}`

  const sectionTitles = [
    '1. Overview & Problem Framing',
    '2. Core Design & Analysis',
    '3. Implementation & Verification',
    '4. Findings & Conclusion',
    '5. Appendix & References'
  ]

  const pagesLines = []
  for (let p = 1; p <= totalPages; p += 1) {
    const lines = []
    if (p === 1) {
      lines.push({ type: 'h1', text: title })
      lines.push({
        type: 'meta',
        text: `Submitted by ${studentName}${courseCode ? ` | ${courseCode}` : ''}${submittedAt ? ` | ${submittedAt}` : ''}`
      })
      lines.push({
        type: 'meta',
        text: `Document: ${fileName}${size ? ` | ${size}` : ''} | ${totalPages} page${totalPages === 1 ? '' : 's'}`
      })
      lines.push({ type: 'spacer' })
      if (note) {
        for (const chunk of wrapLine(`Student note: "${note}"`, 72)) {
          lines.push({ type: 'box', text: chunk })
        }
      }
      lines.push({ type: 'h2', text: sectionTitles[0] })
      for (const chunk of wrapLine(
        `This submission presents ${studentName}'s completed work for ${title}. Key structures, decisions, and supporting rationale are documented across ${totalPages} page${totalPages === 1 ? '' : 's'}.`
      )) {
        lines.push({ type: 'body', text: chunk })
      }
      lines.push({ type: 'spacer' })
      lines.push({ type: 'h2', text: 'Key Deliverables Covered' })
      lines.push({ type: 'body', text: '- Primary model definitions, relationships, and constraints' })
      lines.push({ type: 'body', text: '- Normalization steps and structural validation checks' })
      lines.push({ type: 'body', text: '- Supporting diagrams, notes, and verification summary' })
    } else {
      const sec = sectionTitles[Math.min(p - 1, sectionTitles.length - 1)]
      lines.push({ type: 'h2', text: `${sec}` })
      lines.push({ type: 'meta', text: `${title} - ${studentName}` })
      lines.push({ type: 'spacer' })
      for (const chunk of wrapLine(
        `Continuation of ${title} (page ${p} of ${totalPages}). Detailed breakdown of methodology, component structure, and test verification results prepared by ${studentName}.`
      )) {
        lines.push({ type: 'body', text: chunk })
      }
      lines.push({ type: 'spacer' })
      lines.push({ type: 'box', text: `Section ${p} Summary: All requirements verified for ${courseCode || 'course'} rubric.` })
    }
    pagesLines.push(lines)
  }

  // Assemble PDF objects:
  // 1: Catalog, 2: Pages, 3: Font Regular, 4: Font Bold,
  // 5..4+N: Page objects, 5+N..4+2N: Content streams
  const objects = []
  const pageIds = Array.from({ length: totalPages }, (_, i) => 5 + i)

  objects.push(`1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`)
  objects.push(`2 0 obj\n<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${totalPages} >>\nendobj\n`)
  objects.push(`3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n`)
  objects.push(`4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n`)

  for (let i = 0; i < totalPages; i += 1) {
    const pageObjId = 5 + i
    const contentObjId = 5 + totalPages + i
    objects.push(
      `${pageObjId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentObjId} 0 R >>\nendobj\n`
    )
  }

  for (let i = 0; i < totalPages; i += 1) {
    const contentObjId = 5 + totalPages + i
    const stream = buildPageStream(pagesLines[i], i + 1, totalPages, headerTitle)
    objects.push(
      `${contentObjId} 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj\n`
    )
  }

  const encoder = new TextEncoder()
  const header = '%PDF-1.4\n'
  let offset = encoder.encode(header).length
  const offsets = [0]
  const chunks = [header]

  for (const obj of objects) {
    offsets.push(offset)
    chunks.push(obj)
    offset += encoder.encode(obj).length
  }

  const xrefStart = offset
  const xrefLines = [`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`]
  for (let i = 1; i < offsets.length; i += 1) {
    xrefLines.push(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`)
  }
  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`
  chunks.push(xrefLines.join(''), trailer)

  return new Blob(chunks, { type: 'application/pdf' })
}
