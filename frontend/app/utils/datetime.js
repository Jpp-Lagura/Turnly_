const parts = (date, timeZone, opts) =>
  Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone, ...opts })
      .formatToParts(date)
      .map((p) => [p.type, p.value])
  )

export function formatDate(value, format = 'mdy-short', timeZone = 'America/New_York') {
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  const n = parts(d, timeZone, { year: 'numeric', month: '2-digit', day: '2-digit' })
  const s = parts(d, timeZone, { month: 'short', day: 'numeric' })

  switch (format) {
    case 'dmy-short': return `${s.day} ${s.month} ${n.year}`
    case 'mdy': return `${n.month}/${n.day}/${n.year}`
    case 'iso': return `${n.year}-${n.month}-${n.day}`
    default: return `${s.month} ${s.day}, ${n.year}`
  }
}

export function formatTime(value, format = '12h', timeZone = 'America/New_York') {
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  const is24 = format === '24h'
  return new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour: is24 ? '2-digit' : 'numeric',
    minute: '2-digit',
    ...(is24 ? { hourCycle: 'h23' } : { hour12: true })
  }).format(d)
}