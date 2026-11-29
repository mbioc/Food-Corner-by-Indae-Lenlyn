// Christmas / New Year slot rules, shared by the holiday page, the admin panel and /api/order.

/**
 * @typedef {{ pool: string, kind: string, ref_id: string | null }} HolidayItem
 * @typedef {{ event_date: string, pool: string, label: string, slots: number, used: number, sort: number, open?: boolean }} HolidayPool
 */

// Down payments for these pools may be the smaller bilao minimum.
export const BILAO_POOLS = ['bilao', 'belly-bilao']

/** The pool an order line (or saved order item) uses up, or null when it isn't on the holiday menu. */
export function poolOf(line, items) {
  const refId = line.refId ?? line.ref_id
  const hit = items.find((h) => h.kind === line.kind && (h.ref_id === null || h.ref_id === refId))
  return hit ? hit.pool : null
}

/**
 * Slots each pool needs for these lines: { pool: qty }. Lines outside the holiday menu are skipped.
 * @returns {Record<string, number>}
 */
export function slotsNeeded(lines, items) {
  /** @type {Record<string, number>} */
  const need = {}
  for (const l of lines) {
    const pool = poolOf(l, items)
    if (pool) need[pool] = (need[pool] ?? 0) + Math.max(1, Math.floor(Number(l.qty) || 1))
  }
  return need
}

/** Lines that aren't allowed on a holiday date: anything off the holiday menu (no paluto on holidays). */
export function offMenuLines(lines, items) {
  return lines.filter((l) => !poolOf(l, items) && l.kind !== 'packaging' && !(l.kind === 'extra' && l.refId === 'tupperware'))
}

/** Smallest down payment for a holiday order: the bilao minimum when every slot item is a bilao. */
export function holidayDownMin(lines, items, settings) {
  const pools = lines.map((l) => poolOf(l, items)).filter(Boolean)
  const bilaoOnly = pools.length > 0 && pools.every((p) => BILAO_POOLS.includes(p))
  return bilaoOnly ? settings.downpayment_min_bilao : settings.downpayment_min
}

/** "YYYY-MM-DD" for a date value from Postgres (a Date at Manila midnight, or a string). */
export function isoDay(v) {
  if (typeof v === 'string') return v.slice(0, 10)
  return new Date(v.getTime() + 8 * 3600e3).toISOString().slice(0, 10)
}
