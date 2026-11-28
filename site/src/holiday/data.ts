import { useCallback, useEffect, useState } from 'react'
import type { HolidayItem, HolidayPool } from '../shared/holiday.js'

const SB_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined
const SB_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

export interface HolidaySettings {
  enabled: boolean
  title: string
  downpayment_min: number
  downpayment_min_bilao: number
  pay_by: string // YYYY-MM-DD
}

export interface HolidayData {
  settings: HolidaySettings
  pools: HolidayPool[]
  items: HolidayItem[]
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${SB_URL}/rest/v1/${path}`, { ...init, headers: { apikey: SB_KEY!, Authorization: `Bearer ${SB_KEY}`, 'content-type': 'application/json' } })
  if (!res.ok) throw new Error(`${res.status}`)
  return res.json()
}

export async function fetchHoliday(): Promise<HolidayData> {
  const [settings, pools, items] = await Promise.all([
    call<HolidaySettings[]>('holiday_settings?select=*&id=eq.1'),
    call<HolidayPool[]>('rpc/holiday_slots', { method: 'POST', body: '{}' }),
    call<HolidayItem[]>('holiday_items?select=*'),
  ])
  return { settings: settings[0], pools, items }
}

/** Holiday settings and live slot counts, refreshed every minute so "slots left" stays honest. */
export function useHoliday() {
  const [data, setData] = useState<HolidayData | null>(null)
  const [error, setError] = useState(false)
  const reload = useCallback(() => {
    fetchHoliday()
      .then((d) => {
        setData(d)
        setError(false)
      })
      .catch(() => setError(true))
  }, [])
  useEffect(() => {
    reload()
    const t = window.setInterval(reload, 60_000)
    return () => window.clearInterval(t)
  }, [reload])
  return { data, error, reload }
}

export const DAY_LABEL: Record<string, { short: string; long: string; greeting: string }> = {
  '12-24': { short: 'Dec 24', long: 'Christmas Eve', greeting: 'Noche Buena' },
  '12-31': { short: 'Dec 31', long: "New Year's Eve", greeting: 'Media Noche' },
}
export const dayInfo = (iso: string) => DAY_LABEL[iso.slice(5)] ?? { short: iso, long: 'Holiday', greeting: 'Handaan' }
