import { ArrowRight } from '@phosphor-icons/react'
import { asset } from '../lib/asset'
import { todayISO } from '../lib/checkout'
import { useMenu } from '../lib/menu'

/** A strip above the header while Christmas / New Year orders are open. */
export function HolidayBanner() {
  const { holiday } = useMenu()
  const upcoming = holiday.dates.filter((d) => d >= todayISO()).sort()
  if (!holiday.enabled || !upcoming.length) return null
  const label = upcoming.map((d) => new Date(`${d}T00:00:00`).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })).join(' & ')
  return (
    <a href={asset('/holiday-season')} className="pasko block text-center text-sm font-semibold">
      <span className="mx-auto flex max-w-7xl items-center justify-center gap-2 px-4 py-2.5">
        <span aria-hidden>🎄</span>
        <span>
          Christmas & New Year orders are open for <span className="text-sun">{label}</span>. Limited slots!
        </span>
        <span className="inline-flex items-center gap-1 text-sun underline">
          Order here <ArrowRight size={14} weight="bold" />
        </span>
      </span>
    </a>
  )
}
