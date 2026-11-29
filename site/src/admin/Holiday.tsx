import { ArrowSquareOut, Plus, Storefront, Truck } from '@phosphor-icons/react'
import { useEffect, useMemo, useState } from 'react'
import { Button, Field, inputClass } from '../components/ui'
import { asset } from '../lib/asset'
import { poolOf, type HolidayItem } from '../shared/holiday.js'
import { useAdmin } from './data'
import { fmtTime, peso } from './meta'
import { OrderDrawer } from './OrderDrawer'
import { supabase } from './sb'
import { Empty, Page, PayPill, StatusPill, Toggle } from './ui'
import { WalkInSheet } from './WalkIn'

interface Settings {
  enabled: boolean
  title: string
  downpayment_min: number
  downpayment_min_bilao: number
  pay_by: string
}
interface Pool {
  event_date: string
  pool: string
  label: string
  slots: number
  sort: number
  open: boolean
}

const DAY: Record<string, string> = { '12-24': "Christmas Eve · Dec 24", '12-31': "New Year's Eve · Dec 31" }
const dayName = (d: string) => DAY[d.slice(5)] ?? d

/** Christmas / New Year: slots used per item and per day, the holiday orders, and the page settings. */
export function Holiday() {
  const { me, orders, toast, reload } = useAdmin()
  const owner = me.role === 'owner'
  const [settings, setSettings] = useState<Settings | null>(null)
  const [pools, setPools] = useState<Pool[]>([])
  const [items, setItems] = useState<HolidayItem[]>([])
  const [day, setDay] = useState<string | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const [edits, setEdits] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [walkIn, setWalkIn] = useState(false)

  const load = async () => {
    const [s, p, i] = await Promise.all([
      supabase.from('holiday_settings').select('*').eq('id', 1).single(),
      supabase.from('holiday_pools').select('*').order('event_date').order('sort'),
      supabase.from('holiday_items').select('*'),
    ])
    if (s.data) setSettings(s.data as Settings)
    setPools((p.data as Pool[]) ?? [])
    setItems((i.data as HolidayItem[]) ?? [])
  }
  useEffect(() => {
    load()
  }, [])

  const dates = useMemo(() => [...new Set(pools.map((p) => p.event_date))], [pools])
  const current = day && dates.includes(day) ? day : dates[0]

  // Slots used, counted live from the orders on screen (cancelled orders give their slots back).
  const used = useMemo(() => {
    const u: Record<string, number> = {}
    for (const o of orders) {
      if (o.status === 'cancelled' || !dates.includes(o.event_date)) continue
      for (const it of o.items) {
        const pool = poolOf(it, items)
        if (pool) u[`${o.event_date}|${pool}`] = (u[`${o.event_date}|${pool}`] ?? 0) + (Number(it.qty) || 1)
      }
    }
    return u
  }, [orders, items, dates])

  const dayOrders = useMemo(() => orders.filter((o) => o.event_date === current).sort((a, b) => (a.event_time ?? '99').localeCompare(b.event_time ?? '99') || a.created_at.localeCompare(b.created_at)), [orders, current])
  const open = orders.find((o) => o.id === openId) ?? null

  const saveSettings = async (patch: Partial<Settings>, done: string) => {
    if (!settings) return
    setBusy(true)
    const { data, error } = await supabase.from('holiday_settings').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', 1).select().single()
    setBusy(false)
    if (error) return toast(`Couldn't save: ${error.message}`)
    setSettings(data as Settings)
    toast(done)
  }

  // Open or close a whole holiday day for website orders (New Year opens after Christmas fills up).
  const setDayOpen = async (d: string, open: boolean) => {
    setBusy(true)
    const { error } = await supabase.from('holiday_pools').update({ open }).eq('event_date', d)
    setBusy(false)
    if (error) return toast(`Couldn't save: ${error.message}`)
    setPools((list) => list.map((x) => (x.event_date === d ? { ...x, open } : x)))
    toast(`${dayName(d)} is ${open ? 'open for orders' : 'closed for now'}`)
  }

  const saveSlots = async (p: Pool) => {
    const key = `${p.event_date}|${p.pool}`
    const n = Math.max(0, Math.round(Number(edits[key])))
    if (!Number.isFinite(n)) return
    setBusy(true)
    const { error } = await supabase.from('holiday_pools').update({ slots: n }).eq('event_date', p.event_date).eq('pool', p.pool)
    setBusy(false)
    if (error) return toast(`Couldn't save: ${error.message}`)
    setPools((list) => list.map((x) => (x === p ? { ...x, slots: n } : x)))
    setEdits(({ [key]: _gone, ...rest }) => rest)
    toast(`${p.label}: ${n} slots`)
  }

  if (!settings) return <Page title="Holiday orders"><div className="h-64 animate-pulse rounded-[20px] bg-ink/5" /></Page>

  return (
    <Page
      title="Holiday orders"
      actions={
        <>
        <Button variant="leaf" size="sm" disabled={!current} onClick={() => setWalkIn(true)}>
          <Plus size={16} weight="bold" /> Add walk-in order
        </Button>
        <a href={asset('/holiday-season')} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center gap-1.5 rounded-[12px] bg-white px-3 text-sm font-semibold text-leaf ring-1 ring-inset ring-ink/12">
          Open the Christmas page <ArrowSquareOut size={16} weight="bold" />
        </a>
        </>
      }
    >
      <div className="mb-5 flex flex-wrap items-center gap-3 rounded-[16px] bg-white p-4 ring-1 ring-inset ring-ink/8">
        {owner && <Toggle checked={settings.enabled} label="Christmas page open" onChange={(v) => saveSettings({ enabled: v }, v ? 'Christmas page is open' : 'Christmas page is closed')} />}
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{settings.enabled ? 'The Christmas page is open for orders' : 'The Christmas page is closed'}</p>
          <p className="text-sm text-ink-soft">While it's open, Dec 24 and Dec 31 only take holiday-menu orders, and the main site shows a banner.</p>
        </div>
      </div>

      <div className="mb-5 flex flex-wrap gap-2" role="tablist" aria-label="Holiday date">
        {dates.map((d) => {
          const total = pools.filter((p) => p.event_date === d).reduce((n, p) => n + p.slots, 0)
          const taken = pools.filter((p) => p.event_date === d).reduce((n, p) => n + (used[`${d}|${p.pool}`] ?? 0), 0)
          return (
            <button
              key={d}
              type="button"
              role="tab"
              aria-selected={d === current}
              onClick={() => setDay(d)}
              className={`inline-flex h-11 cursor-pointer items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors ${d === current ? 'bg-chili text-white' : 'bg-white ring-1 ring-inset ring-ink/12 hover:ring-chili/50'}`}
            >
              {dayName(d)}
              {pools.some((p) => p.event_date === d && !p.open) && <span className={`rounded-full px-2 text-xs ${d === current ? 'bg-white/20' : 'bg-chili/10 text-chili'}`}>Closed</span>}
              <span className={`num rounded-full px-2 text-xs ${d === current ? 'bg-white/20' : 'bg-ink/6'}`}>
                {taken}/{total}
              </span>
            </button>
          )
        })}
      </div>

      {current && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-[16px] bg-white p-4 ring-1 ring-inset ring-ink/8">
          {owner && <Toggle checked={pools.some((p) => p.event_date === current && p.open)} label={`${dayName(current)} open for orders`} onChange={(v) => setDayOpen(current, v)} />}
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{pools.some((p) => p.event_date === current && p.open) ? `${dayName(current)} is open for website orders` : `${dayName(current)} is closed for now`}</p>
            <p className="text-sm text-ink-soft">While a day is closed, it's hidden from the Christmas page and the website won't take orders for it. Walk-ins can still be added here.</p>
          </div>
        </div>
      )}

      {current && (
        <section aria-label="Slots">
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {pools
              .filter((p) => p.event_date === current)
              .map((p) => {
                const key = `${p.event_date}|${p.pool}`
                const u = used[key] ?? 0
                const left = p.slots - u
                const pct = p.slots ? Math.min(100, (u / p.slots) * 100) : 100
                const hot = left <= Math.max(5, Math.round(p.slots * 0.15))
                return (
                  <li key={key} className="rounded-[18px] bg-white p-4 ring-1 ring-inset ring-ink/8">
                    <p className="font-semibold">{p.label}</p>
                    <p className="num display mt-1 text-3xl font-extrabold">
                      {u}
                      <span className="text-lg text-ink-soft"> / {p.slots}</span>
                    </p>
                    <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-ink/8">
                      <div className={`h-full rounded-full ${left < 0 ? 'bg-chili' : hot ? 'bg-chili/80' : 'bg-leaf'}`} style={{ width: `${pct}%` }} />
                    </div>
                    <p className={`num mt-1.5 text-sm font-semibold ${left <= 0 || hot ? 'text-chili' : 'text-leaf'}`}>
                      {left < 0 ? `Overbooked by ${-left}` : left === 0 ? 'Fully booked' : `${left} left`}
                    </p>
                    {owner && (
                      <div className="mt-3 flex items-end gap-2">
                        <label className="flex-1">
                          <span className="text-xs font-semibold text-ink-soft">Slots</span>
                          <input type="number" min={0} inputMode="numeric" className={`num mt-1 ${inputClass()} !h-10`} value={edits[key] ?? String(p.slots)} onChange={(e) => setEdits((s) => ({ ...s, [key]: e.target.value }))} />
                        </label>
                        <Button variant="ghost" size="sm" disabled={busy || edits[key] === undefined || Number(edits[key]) === p.slots} onClick={() => saveSlots(p)}>
                          Save
                        </Button>
                      </div>
                    )}
                  </li>
                )
              })}
          </ul>
        </section>
      )}

      <section className="mt-8" aria-labelledby="hol-orders-h">
        <h2 id="hol-orders-h" className="display text-xl font-extrabold">
          Orders for {current ? dayName(current) : '—'} <span className="num text-ink-soft">({dayOrders.filter((o) => o.status !== 'cancelled').length})</span>
        </h2>
        {dayOrders.length === 0 ? (
          <div className="mt-3">
            <Empty title="No orders for this day yet" />
          </div>
        ) : (
          <ul className="mt-3 grid gap-2">
            {dayOrders.map((o) => {
              const balance = o.subtotal - o.amount_paid
              return (
                <li key={o.id}>
                  <button
                    type="button"
                    onClick={() => setOpenId(o.id)}
                    className={`grid w-full cursor-pointer grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 rounded-[16px] bg-white p-4 text-left ring-1 ring-inset ring-ink/8 transition-shadow hover:ring-leaf/40 md:grid-cols-[80px_1.5fr_1fr_110px_auto] ${o.status === 'cancelled' ? 'opacity-55' : ''}`}
                  >
                    <p className="num font-bold">{fmtTime(o.event_time)}</p>
                    <div className="col-span-2 min-w-0 md:col-span-1">
                      <p className="truncate font-semibold">
                        {o.customer_name} <span className="num font-normal text-ink-soft">· {o.id}</span>
                      </p>
                      <p className="truncate text-sm text-ink-soft">{o.items.map((i) => `${i.qty}× ${i.title}`).join(', ')}</p>
                    </div>
                    <p className="hidden items-center gap-1.5 truncate text-sm text-ink-soft md:flex">
                      {o.zone_id === 'pickup' ? <Storefront size={16} /> : <Truck size={16} />}
                      {o.zone_id === 'pickup' ? 'Pick-up' : o.zone_label}
                    </p>
                    <p className="num font-bold md:text-right">{peso(o.subtotal)}</p>
                    <div className="col-span-2 flex flex-wrap items-center gap-1.5 md:col-span-1 md:justify-end">
                      <StatusPill status={o.status} />
                      {o.status !== 'cancelled' && <PayPill status={o.payment_status} />}
                      {o.status !== 'cancelled' && balance > 0 && !o.balance_paid_at && (
                        <span className="num inline-flex h-6 items-center whitespace-nowrap rounded-full bg-chili/10 px-2.5 text-xs font-bold text-chili">Balance {peso(balance)}</span>
                      )}
                      {o.status !== 'cancelled' && (balance <= 0 || o.balance_paid_at) && <span className="inline-flex h-6 items-center whitespace-nowrap rounded-full bg-leaf/12 px-2.5 text-xs font-bold text-leaf-700">Fully paid</span>}
                    </div>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {owner && (
        <section className="mt-8 rounded-[18px] bg-white p-4 ring-1 ring-inset ring-ink/8 md:p-5" aria-labelledby="hol-rules-h">
          <h2 id="hol-rules-h" className="display text-lg font-extrabold">
            Payment rules
          </h2>
          <HolidayRules settings={settings} busy={busy} onSave={(patch) => saveSettings(patch, 'Holiday payment rules saved')} />
        </section>
      )}

      <OrderDrawer order={open} onClose={() => setOpenId(null)} />
      {current && (
        <WalkInSheet
          open={walkIn}
          onClose={() => setWalkIn(false)}
          holiday={{ date: current, label: dayName(current), items }}
          onSaved={(o) => {
            void reload()
            setOpenId(o.id)
          }}
        />
      )}
    </Page>
  )
}

function HolidayRules({ settings, busy, onSave }: { settings: Settings; busy: boolean; onSave: (p: Partial<Settings>) => void }) {
  const [min, setMin] = useState(String(settings.downpayment_min))
  const [minBilao, setMinBilao] = useState(String(settings.downpayment_min_bilao))
  const [payBy, setPayBy] = useState(settings.pay_by)
  const changed = Number(min) !== settings.downpayment_min || Number(minBilao) !== settings.downpayment_min_bilao || payBy !== settings.pay_by
  return (
    <div className="mt-3 grid gap-4 sm:grid-cols-3">
      <Field label="Smallest down payment (₱)" htmlFor="hol-min">
        <input id="hol-min" type="number" min={0} className={`num ${inputClass()}`} value={min} onChange={(e) => setMin(e.target.value)} />
      </Field>
      <Field label="For bilao-only orders (₱)" htmlFor="hol-min-bilao">
        <input id="hol-min-bilao" type="number" min={0} className={`num ${inputClass()}`} value={minBilao} onChange={(e) => setMinBilao(e.target.value)} />
      </Field>
      <Field label="Fully paid by" htmlFor="hol-payby" hint="After this day, holiday orders must be paid in full.">
        <input id="hol-payby" type="date" className={`num ${inputClass()}`} value={payBy} onChange={(e) => setPayBy(e.target.value)} />
      </Field>
      <div className="sm:col-span-3">
        <Button variant="leaf" size="sm" disabled={busy || !changed} onClick={() => onSave({ downpayment_min: Math.max(0, Math.round(Number(min))), downpayment_min_bilao: Math.max(0, Math.round(Number(minBilao))), pay_by: payBy })}>
          Save payment rules
        </Button>
      </div>
    </div>
  )
}
