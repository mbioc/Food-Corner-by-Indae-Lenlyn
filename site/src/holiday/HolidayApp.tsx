import { ArrowLeft, CalendarCheck, Check, Gift, MessengerLogo, Plus, Wallet } from '@phosphor-icons/react'
import { useMemo, useRef, useState } from 'react'
import { ChatFirst } from '../components/ChatFirst'
import { Checkout } from '../components/Checkout'
import { PackageBuilder } from '../components/PackageBuilder'
import { TableBar } from '../components/TableBar'
import { TableSheet } from '../components/TableSheet'
import { Button, CheckChips } from '../components/ui'
import type { Package } from '../data/menu'
import { asset } from '../lib/asset'
import { messengerUrl, todayISO } from '../lib/checkout'
import { MenuProvider, useMenu } from '../lib/menu'
import { OrderProvider, peso, useOrder } from '../lib/order'
import { holidayDownMin, slotsNeeded } from '../shared/holiday.js'
import { EXTRAS } from '../shared/pricing.js'
import { dayInfo, useHoliday, type HolidayData } from './data'

/** Christmas Eve and New Year's Eve ordering. Its table is kept apart from the regular menu's. */
export default function HolidayApp() {
  return (
    <MenuProvider>
      <OrderProvider storageKey="fc-holiday-v1">
        <HolidayPage />
      </OrderProvider>
    </MenuProvider>
  )
}

/** The Filipino parol (Christmas star lantern), drawn in the brand gold. */
function Parol({ className = '', size = 64 }: { className?: string; size?: number }) {
  return (
    <svg viewBox="0 0 100 130" width={size} height={size * 1.3} className={className} aria-hidden>
      <polygon points="50,4 61,36 95,37 68,57 78,90 50,71 22,90 32,57 5,37 39,36" fill="#fae02c" stroke="#e9c80f" strokeWidth="2" />
      <polygon points="50,24 56,40 73,41 59,51 64,68 50,58 36,68 41,51 27,41 44,40" fill="#c8321f" opacity=".85" />
      <circle cx="50" cy="48" r="6" fill="#fbfcc6" />
      <path d="M40 88 C38 104 34 114 30 126 M50 76 C50 96 50 110 50 128 M60 88 C62 104 66 114 70 126" stroke="#fae02c" strokeWidth="3" fill="none" strokeLinecap="round" />
    </svg>
  )
}

type CardKind = 'belly' | 'whole' | 'package'
interface Card {
  pool: string
  kind: CardKind
  packageId?: string
  title: string
  blurb: string
  img: string
  shared?: string // note when the pool is shared with another card
}

const CARDS: Card[] = [
  { pool: 'promo', kind: 'package', packageId: 'xmas-promo', title: 'Christmas Promo Menu', blurb: '3 kg lechon belly, Pork Menudo, Pork Humba, Spicy Chicken Buffalo and 30 pcs Pork Lumpia.', img: '/img/hero/lechon-belly.webp' },
  { pool: 'belly', kind: 'belly', title: 'Lechon Belly', blurb: 'Crispy skin, juicy inside. Pick the size.', img: '/img/hero/lechon-belly.webp' },
  { pool: 'lechon', kind: 'package', packageId: 'xmas-lechon', title: 'Christmas Eve Lechon Package', blurb: 'Whole lechon with Pork Ribs Caldereta, Pork Humba, Lumpia (100 pcs), Fried Chicken and Bam-i.', img: '/img/holiday/xmas-lechon.webp', shared: 'Shares its slots with Whole Lechon' },
  { pool: 'lechon', kind: 'whole', title: 'Whole Lechon', blurb: 'Priced by live weight. Add paluto from the laman-loob if you like.', img: '/img/hero/lechon-spit.webp', shared: 'Shares its slots with the Lechon Package' },
  { pool: 'belly-bilao', kind: 'package', packageId: 'bilao-belly', title: '3 Bilao with Lechon Belly', blurb: 'Spaghetti or Bam-i, Fried Chicken or Buffalo, Lumpia, plus 3 kg belly. Good for 17.', img: '/img/hero/bilao-spaghetti.webp' },
  { pool: 'bilao', kind: 'package', packageId: 'three-bilao', title: '3 Bilao, large', blurb: 'Spaghetti or Bam-i, Fried Chicken or Buffalo, and 50 pcs Lumpia. Good for 15 to 17.', img: '/img/hero/bilao-lumpia.webp' },
]

/** `left` already takes off what's on this customer's table. */
function SlotMeter({ left, slots, inCart }: { left: number; slots: number; inCart: number }) {
  const pct = slots ? Math.max(0, Math.min(100, ((slots - left) / slots) * 100)) : 100
  const out = left <= 0
  const low = !out && left <= Math.max(5, Math.round(slots * 0.15))
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className={`font-bold ${out || low ? 'text-chili' : 'text-leaf'}`}>
          {out ? (inCart ? 'No more slots left' : 'Fully booked') : low ? `Only ${left} slots left!` : `${left} of ${slots} slots left`}
        </span>
        {inCart > 0 && <span className="num text-xs font-semibold text-ink-soft">{inCart} on your table</span>}
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-ink/10" role="meter" aria-valuemin={0} aria-valuemax={slots} aria-valuenow={slots - left} aria-label="Slots booked">
        <div className={`h-full rounded-full ${out || low ? 'bg-chili' : 'bg-leaf'}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

function HolidayPage() {
  const { data, error } = useHoliday()
  const menu = useMenu()
  const { lines, add } = useOrder()
  const dates = useMemo(() => [...new Set((data?.pools ?? []).map((p) => p.event_date))].filter((d) => d >= todayISO()), [data])
  const [picked, setPicked] = useState<string | null>(null)
  const date = picked && dates.includes(picked) ? picked : dates[0]
  const [tableOpen, setTableOpen] = useState(false)
  const [chatOpen, setChatOpen] = useState(false)
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [building, setBuilding] = useState<Package | null>(null)

  if (error && !data) return <Closed text="We couldn't load the holiday menu. Please check your connection and try again." />
  if (!data || !menu.live) return <Shell><div className="mx-auto h-96 max-w-6xl animate-pulse rounded-[28px] bg-white/10" /></Shell>
  if (!data.settings?.enabled || !date) return <Closed text="Christmas and New Year orders are closed for now. See you next season!" />

  const info = dayInfo(date)
  const need = slotsNeeded(lines, data.items)
  const poolFor = (pool: string) => data.pools.find((p) => p.event_date === date && p.pool === pool)
  const leftFor = (pool: string) => {
    const p = poolFor(pool)
    return p ? Math.max(0, p.slots - p.used - (need[pool] ?? 0)) : 0
  }
  const payBy = new Date(`${data.settings.pay_by}T00:00:00`).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })
  const canDown = todayISO() <= data.settings.pay_by
  const totalLeft = (d: string) => data.pools.filter((p) => p.event_date === d).reduce((n, p) => n + Math.max(0, p.slots - p.used), 0)

  return (
    <Shell>
      {/* Hero */}
      <section className="relative mx-auto max-w-6xl px-4 pb-6 pt-8 md:px-8 md:pt-12">
        <Parol className="absolute right-4 top-2 hidden drop-shadow-[0_6px_20px_rgba(250,224,44,.35)] sm:block md:right-10" size={84} />
        <p className="font-semibold uppercase tracking-[0.18em] text-sun">Maligayang Pasko · Limited slots</p>
        <h1 className="display mt-3 max-w-3xl text-[2.6rem] font-extrabold leading-[1.02] text-white md:text-6xl">
          {data.settings.title} <span className="text-sun">handaan</span>, cooked by Lenlyn
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-white/85">Lechon belly, whole lechon and holiday packages for Noche Buena and Media Noche. Slots are limited, so book early.</p>

        <div className="mt-7 grid gap-3 sm:grid-cols-2 md:max-w-2xl" role="radiogroup" aria-label="Holiday date">
          {dates.map((d) => {
            const on = d === date
            const di = dayInfo(d)
            return (
              <button
                key={d}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setPicked(d)}
                className={`cursor-pointer rounded-[20px] p-4 text-left transition-colors ${on ? 'bg-sun text-ink shadow-[0_12px_30px_-12px_rgba(250,224,44,.6)]' : 'bg-white/10 text-white ring-1 ring-inset ring-white/20 hover:bg-white/16'}`}
              >
                <span className="flex items-center justify-between gap-3">
                  <span className="display text-2xl font-extrabold">{di.short}</span>
                  {on && <Check size={20} weight="bold" />}
                </span>
                <span className="block font-semibold">
                  {di.long} · {di.greeting}
                </span>
                <span className={`num mt-1 block text-sm ${on ? 'text-ink/70' : 'text-white/70'}`}>{totalLeft(d)} slots left</span>
              </button>
            )
          })}
        </div>
      </section>

      {/* Rules */}
      <section className="mx-auto max-w-6xl px-4 md:px-8" aria-label="Holiday order rules">
        <ul className="grid gap-3 rounded-[22px] bg-tag p-4 text-ink sm:grid-cols-3 md:p-5">
          <li className="flex gap-3">
            <Wallet size={26} weight="duotone" className="shrink-0 text-chili" />
            <span className="text-sm">
              <b className="block">Down payment</b>
              {canDown ? (
                <>
                  At least <span className="num font-semibold">{peso(data.settings.downpayment_min)}</span>, or <span className="num font-semibold">{peso(data.settings.downpayment_min_bilao)}</span> for bilao orders.
                </>
              ) : (
                'Holiday orders are now paid in full.'
              )}
            </span>
          </li>
          <li className="flex gap-3">
            <CalendarCheck size={26} weight="duotone" className="shrink-0 text-chili" />
            <span className="text-sm">
              <b className="block">Fully paid by {payBy}</b>
              Pay the balance on or before {payBy}. Bayad na tanan sa {payBy}.
            </span>
          </li>
          <li className="flex gap-3">
            <Gift size={26} weight="duotone" className="shrink-0 text-chili" />
            <span className="text-sm">
              <b className="block">Limited slots</b>
              Each item has a set number of slots for {info.short}. When it's full, it's full.
            </span>
          </li>
        </ul>
      </section>

      {/* Menu */}
      <section className="mx-auto max-w-6xl px-4 pb-32 pt-10 md:px-8" aria-labelledby="xmas-menu-h">
        <h2 id="xmas-menu-h" className="display text-3xl font-extrabold text-white md:text-4xl">
          {info.long} menu <span className="text-sun">· {info.short}</span>
        </h2>
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {CARDS.map((c) => {
            const pool = poolFor(c.pool)
            if (!pool) return null
            const pkg = c.packageId ? [...menu.packages, ...menu.holidayPackages].find((p) => p.id === c.packageId) : undefined
            if (c.kind === 'package' && !pkg) return null
            return (
              <HolidayCard
                key={`${c.pool}-${c.kind}-${c.packageId ?? ''}`}
                card={c}
                pkg={pkg}
                left={leftFor(c.pool)}
                slots={pool.slots}
                inCart={need[c.pool] ?? 0}
                onBuild={setBuilding}
                onAddPackage={(p, from) => add({ kind: 'package', refId: p.id, choices: {}, addOns: {} }, from)}
              />
            )
          })}
        </div>
        <p className="mt-8 text-sm text-white/70">
          Want something from the regular menu on another day?{' '}
          <a href={asset('/')} className="font-semibold text-sun underline">
            See the full menu
          </a>
          .
        </p>
      </section>

      <TableBar onOpen={() => setTableOpen(true)} />
      <TableSheet
        open={tableOpen}
        onClose={() => setTableOpen(false)}
        onCheckout={() => {
          setTableOpen(false)
          setChatOpen(true)
        }}
      />
      <ChatFirst
        open={chatOpen}
        onClose={() => setChatOpen(false)}
        onContinue={() => {
          setChatOpen(false)
          setCheckoutOpen(true)
        }}
      />
      <PackageBuilder pkg={building} onClose={() => setBuilding(null)} />
      <Checkout
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        holiday={{ date, label: info.long, downMin: holidayDownMin(lines, data.items, data.settings), canDown, payBy }}
      />
    </Shell>
  )
}

function HolidayCard({
  card,
  pkg,
  left,
  slots,
  inCart,
  onBuild,
  onAddPackage,
}: {
  card: Card
  pkg?: Package
  left: number
  slots: number
  inCart: number
  onBuild: (p: Package) => void
  onAddPackage: (p: Package, from: HTMLElement | null) => void
}) {
  const menu = useMenu()
  const { add } = useOrder()
  const imgRef = useRef<HTMLDivElement>(null)
  const options = card.kind === 'belly' ? menu.belly : card.kind === 'whole' ? menu.whole : []
  const [size, setSize] = useState(options[0]?.id ?? '')
  const [paluto, setPaluto] = useState<string[]>([])
  const PALUTO = EXTRAS.find((e) => e.id === 'paluto')!
  const opt = options.find((o) => o.id === size) ?? options[0]
  const full = left <= 0
  const price = pkg ? pkg.price : (opt?.price ?? 0) + (card.kind === 'whole' ? paluto.length * PALUTO.price : 0)
  const needsBuilder = !!pkg && (pkg.groups.length > 0 || !!pkg.addOns?.length)

  const onAdd = () => {
    if (full) return
    if (pkg) return needsBuilder ? onBuild(pkg) : onAddPackage(pkg, imgRef.current)
    if (!opt) return
    add({ kind: card.kind === 'whole' ? 'lechon' : 'belly', refId: opt.id }, imgRef.current)
    if (card.kind === 'whole' && paluto.length) add({ kind: 'extra', refId: 'paluto', picks: paluto })
  }

  return (
    <article className={`flex flex-col overflow-hidden rounded-[24px] bg-ground text-ink shadow-[0_20px_40px_-24px_rgba(0,0,0,.55)] ${full && !inCart ? 'opacity-70' : ''}`}>
      <div ref={imgRef} className="relative aspect-[16/10] overflow-hidden">
        {card.packageId === 'xmas-promo' && pkg ? (
          // The promo is five dishes: show them together.
          <div className="grid size-full grid-cols-3 grid-rows-2 gap-1 bg-chili/80 p-1">
            {pkg.fixed.slice(0, 5).map((f, i) => (
              <img key={f.name} src={f.img} alt="" className={`size-full rounded-[10px] object-cover ${i === 0 ? 'col-span-2' : ''}`} loading="lazy" />
            ))}
          </div>
        ) : (
          <img src={asset(card.img)} alt="" className="size-full object-cover" loading="lazy" />
        )}
        <span className="absolute left-3 top-3 rounded-full bg-chili px-3 py-1 text-xs font-bold uppercase tracking-wide text-white">Holiday</span>
        {full && !inCart && <span className="absolute inset-0 grid place-items-center bg-ink/55 font-display text-2xl font-extrabold text-white">Fully booked</span>}
      </div>
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <h3 className="display text-xl font-extrabold leading-tight">{card.title}</h3>
          <p className="num display shrink-0 text-2xl font-extrabold text-chili">{peso(price)}</p>
        </div>
        <p className="mt-1.5 text-sm text-ink-soft">{card.blurb}</p>
        {card.shared && <p className="mt-1 text-xs font-semibold text-ink-soft">{card.shared}</p>}

        {options.length > 0 && (
          <div className="mt-4 grid grid-cols-4 gap-2" role="radiogroup" aria-label={`${card.title} size`}>
            {options.map((o) => {
              const on = o.id === opt?.id
              return (
                <button
                  key={o.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setSize(o.id)}
                  className={`cursor-pointer rounded-[12px] px-1 py-2 text-center transition-colors ${on ? 'bg-leaf text-white' : 'bg-white ring-1 ring-inset ring-ink/12 hover:ring-leaf/50'}`}
                >
                  <span className="num display block font-extrabold leading-tight">{o.label}</span>
                  <span className={`num block text-[11px] font-semibold ${on ? 'text-white/80' : 'text-ink-soft'}`}>{peso(o.price)}</span>
                </button>
              )
            })}
          </div>
        )}
        {card.kind === 'whole' && (
          <div className="mt-4">
            <p className="text-sm font-semibold">Paluto sa laman-loob · {peso(PALUTO.price)} per dish</p>
            <div className="mt-2">
              <CheckChips label="Paluto sa laman-loob" options={PALUTO.options} value={paluto} onChange={setPaluto} />
            </div>
          </div>
        )}

        <div className="mt-auto pt-5">
          <SlotMeter left={left} slots={slots} inCart={inCart} />
          <Button className="mt-4 w-full" variant={full ? 'ghost' : 'sun'} disabled={full} onClick={onAdd}>
            {full ? (
              inCart ? 'All slots are on your table' : 'Fully booked'
            ) : needsBuilder ? (
              pkg!.groups.length ? 'Choose dishes' : 'Add to table'
            ) : (
              <>
                <Plus size={18} weight="bold" /> Add to table
              </>
            )}
          </Button>
        </div>
      </div>
    </article>
  )
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="pasko min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0b2e18]/85 backdrop-blur-md">
        <div className="mx-auto flex h-[68px] max-w-6xl items-center gap-3 px-4 md:px-8">
          <a href={asset('/')} className="flex min-w-0 items-center gap-2.5" aria-label="Food Corner, back to the full menu">
            <img src={asset('/img/logo-badge.webp')} alt="" width={44} height={44} className="size-11 shrink-0 rounded-full object-cover ring-2 ring-sun/40" />
            <span className="min-w-0 leading-none">
              <span className="display block truncate text-lg font-extrabold text-sun">Food Corner</span>
              <span className="block truncate text-[13px] font-medium text-white/75">Christmas & New Year</span>
            </span>
          </a>
          <div className="ml-auto flex items-center gap-2">
            <a href={asset('/')} className="hidden h-11 items-center gap-1.5 rounded-[12px] px-3 text-sm font-semibold text-white/85 hover:bg-white/10 sm:inline-flex">
              <ArrowLeft size={16} weight="bold" /> Full menu
            </a>
            <a href={messengerUrl()} target="_blank" rel="noreferrer" className="inline-flex h-11 items-center gap-2 rounded-[12px] bg-sun px-3.5 text-[15px] font-semibold text-ink">
              <MessengerLogo size={20} weight="fill" /> <span className="hidden sm:inline">Message us</span>
            </a>
          </div>
        </div>
      </header>
      {children}
    </div>
  )
}

function Closed({ text }: { text: string }) {
  return (
    <Shell>
      <section className="mx-auto grid max-w-xl place-items-center px-4 py-24 text-center">
        <Parol size={72} />
        <p className="display mt-6 text-2xl font-extrabold text-white">{text}</p>
        <a href={asset('/')} className="mt-6 inline-flex h-12 items-center rounded-[14px] bg-sun px-5 font-semibold text-ink">
          See the full menu
        </a>
      </section>
    </Shell>
  )
}

export type { HolidayData }
