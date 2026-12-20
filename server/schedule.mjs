// Moving an order to another date or time (admin panel).

const day = (iso, opts) => new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString('en-PH', opts)
const clock = (t) => {
  if (!t) return 'pick-up time to confirm'
  const [h, m] = t.split(':').map(Number)
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`
}

export const shortDay = (iso) => day(iso, { month: 'short', day: 'numeric' })
export const scheduleText = (date, time) => `${day(date, { weekday: 'short', month: 'short', day: 'numeric' })}, ${clock(time)}`

/** A real calendar date written as YYYY-MM-DD. */
export function isDay(v) {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false
  const d = new Date(`${v}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v
}
export const isTime = (v) => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v)

/** Rewrites the "When:" line (keeping the occasion and pax) and the holiday day in the first line. */
export function summaryWithSchedule(summary, date, time, holidayDate) {
  if (!summary) return summary
  const lines = summary.split('\n')
  lines[0] = lines[0].replace(/ \([^()]* holiday order\)$/, () => (holidayDate ? ` (${shortDay(date)} holiday order)` : ''))
  const i = lines.findIndex((l) => l.startsWith('When: '))
  if (i >= 0) {
    const [, ...rest] = lines[i].split(' · ')
    lines[i] = [`When: ${day(date, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}, ${clock(time)}`, ...rest].join(' · ')
  }
  return lines.join('\n')
}
