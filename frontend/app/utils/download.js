export function downloadBlob(content, filename, mimeType = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const link = Object.assign(document.createElement('a'), {
    href: url,
    download: filename
  })
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export function toCsv(rows) {
  const escapeCell = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`
  return rows.map((row) => row.map(escapeCell).join(',')).join('\n')
}
