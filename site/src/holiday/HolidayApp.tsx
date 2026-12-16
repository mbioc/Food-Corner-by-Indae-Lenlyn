import { ArrowDown, ArrowLeft, CalendarCheck, Check, Gift, MessengerLogo, Plus, Storefront, Wallet } from '@phosphor-icons/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ChatFirst } from '../components/ChatFirst'
import { Checkout } from '../components/Checkout'
import { PackageBuilder } from '../components/PackageBuilder'
import { TableBar } from '../components/TableBar'
import { TableSheet } from '../components/TableSheet'
import { Button } from '../components/ui'
import type { Package } from '../data/menu'
import { asset } from '../lib/asset'
import { messengerUrl, todayISO } from '../lib/checkout'
import { MenuProvider, useMenu } from '../lib/menu'
import { OrderProvider, peso, useOrder } from '../lib/order'
import { holidayDownMin, slotsNeeded } from '../shared/holiday.js'
import { dayInfo, useHoliday, type HolidayData } from './data'
import { Bauble, ChristmasSky, Firework, Garland, NewYearSky, Parol, SnowyVillage } from './Decor'

/**
 * Christmas Eve and New Year's Eve ordering. Its table is kept apart from the regular menu's.
 * `newYear` is the New Year link (/new-year): the same page with only Dec 31.
 */
export default function HolidayApp({ newYear = false }: { newYear?: boolean }) {
  return (
    <MenuProvider>
      <OrderProvider storageKey="fc-holiday-v1">
        <HolidayPage newYear={newYear} />
      </OrderProvider>
    </MenuProvider>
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
  { pool: 'promo', kind: 'package', packageId: 'ny-promo', title: 'New Year Promo Menu', blurb: '3 kg lechon belly with Pork Menudo, Pork Humba, Pork Sinuglaw and 30 pcs Lumpia. White tupperware is only ₱100 more.', img: '/img/holiday/ny-promo.webp' },
  { pool: 'promo', kind: 'package', packageId: 'xmas-promo', title: 'Christmas Promo Menu', blurb: '3 kg lechon belly with Pork Igado, Pork Humba and Chicken Afritada. White tupperware is only ₱100 more.', img: '/img/holiday/xmas-promo-real.webp' },
  { pool: 'belly', kind: 'belly', title: 'Lechon Belly', blurb: 'Crispy skin, juicy inside. Pick the size.', img: '/img/hero/lechon-belly.webp' },
  { pool: 'lechon', kind: 'package', packageId: 'xmas-lechon', title: 'Christmas Eve Lechon Package', blurb: 'Whole lechon with Pork Ribs Caldereta, Pork Humba, Lumpia (100 pcs), Fried Chicken and Bam-i. White tupperware is ₱150 more.', img: '/img/holiday/xmas-lechon.webp', shared: 'Shares its slots with Whole Lechon' },
  { pool: 'lechon', kind: 'package', packageId: 'ny-lechon', title: 'New Year Lechon Package', blurb: 'Whole lechon with Pork Ribs Caldereta, Pork Humba, Lumpia (100 pcs), Fried Chicken and Bam-i. White tupperware is ₱150 more.', img: '/img/hero/lechon-whole.webp', shared: 'Shares its slots with Whole Lechon' },
  { pool: 'lechon', kind: 'whole', title: 'Whole Lechon', blurb: 'Priced by live weight. No paluto sa laman-loob for holiday orders.', img: '/img/hero/lechon-spit.webp', shared: 'Shares its slots with the Lechon Package' },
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

function HolidayPage({ newYear }: { newYear: boolean }) {
  const { data, error, reload } = useHoliday()
  const menu = useMenu()
  const { lines, add } = useOrder()
  // Only the days Lenlyn has opened (New Year opens later).
  const dates = useMemo(
    () => [...new Set((data?.pools ?? []).filter((p) => p.open !== false).map((p) => p.event_date))].filter((d) => d >= todayISO() && (!newYear || d.endsWith('-12-31'))),
    [data, newYear],
  )
  const [picked, setPicked] = useState<string | null>(null)
  const date = picked && dates.includes(picked) ? picked : dates[0]
  // The page dresses for New Year on the New Year link, or when Dec 31 is picked.
  const ny = newYear || !!date?.endsWith('-12-31')
  const [tableOpen, setTableOpen] = useState(false)
  const [chatOpen, setChatOpen] = useState(false)
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [building, setBuilding] = useState<Package | null>(null)
  // Ask which holiday first on the main holiday link, so New Year customers don't land on a booked-up Christmas menu.
  const [chooser, setChooser] = useState(() => {
    if (newYear) return false
    try {
      return sessionStorage.getItem('fc-holiday-chosen') !== '1'
    } catch {
      return true
    }
  })
  const christmasDay = data?.pools.find((p) => p.event_date.endsWith('-12-24'))?.event_date
  const newYearDay = data?.pools.find((p) => p.event_date.endsWith('-12-31') && p.open !== false)?.event_date
  // From Christmas Eve on, the holiday link hands over to the New Year link.
  const christmasOver = !newYear && !!christmasDay && todayISO() >= christmasDay
  useEffect(() => {
    if (christmasOver) window.location.replace(asset('/new-year'))
  }, [christmasOver])

  const choose = (which: 'christmas' | 'newyear') => {
    try {
      sessionStorage.setItem('fc-holiday-chosen', '1')
    } catch {
      /* private mode: the question just comes back next visit */
    }
    if (which === 'newyear') return window.location.assign(asset('/new-year'))
    if (christmasDay) setPicked(christmasDay)
    setChooser(false)
  }

  if (christmasOver) return <Shell newYear><div className="mx-auto h-96 max-w-6xl animate-pulse rounded-[28px] bg-white/10" /></Shell>
  if (error && !data) return <Closed newYear={newYear} text="We couldn't load the holiday menu. Please check your connection and try again." />
  if (!data || !menu.live) return <Shell newYear={newYear}><div className="mx-auto h-96 max-w-6xl animate-pulse rounded-[28px] bg-white/10" /></Shell>
  if (!data.settings?.enabled || !date) return <Closed newYear={newYear} text="Christmas and New Year orders are closed for now. See you next season!" />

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

  // Items already fully booked on Christmas Eve, so the pop-up can say so up front.
  const christmasFull = christmasDay ? data.pools.filter((p) => p.event_date === christmasDay && p.slots - p.used <= 0).map((p) => p.label) : []
  const showChooser = chooser && !!christmasDay && dates.includes(christmasDay) && !!newYearDay && dates.includes(newYearDay)

  return (
    <Shell newYear={ny}>
      {showChooser && <HolidayChooser christmasFull={christmasFull} onChoose={choose} />}
      {/* Hero */}
      <section className="relative mx-auto grid max-w-6xl gap-8 px-4 pb-8 pt-6 md:grid-cols-[1.25fr_1fr] md:items-center md:px-8 md:pt-10">
        <div>
          <p className="pasko-script text-[1.6rem] leading-snug text-sun drop-shadow-[0_2px_12px_rgba(250,224,44,.35)] md:text-[2.1rem]">
            <span className="whitespace-nowrap">Maayong Pasko ug</span> <span className="whitespace-nowrap">Malipayong Bag-ong Tuig</span>
          </p>
          <h1 className="display mt-2 text-[2.5rem] font-extrabold leading-[1.02] text-white md:text-6xl">
            {newYear ? 'New Year' : data.settings.title} <span className="text-sun">handaan</span>, cooked by Lenlyn
          </h1>
          <p className="mt-4 max-w-xl text-lg text-white/85">
            Lechon belly, whole lechon and holiday packages for Noche Buena and Media Noche, for pick-up at our kitchen. Slots are limited, so book early.
          </p>
          <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-chili px-4 py-1.5 text-sm font-bold text-white shadow-[0_8px_24px_-10px_rgba(200,50,31,.9)]">
            <Gift size={16} weight="fill" /> Limited slots for {dates.map((d) => dayInfo(d).short).join(' and ')}
          </p>
        </div>

        {/* Holiday scene: a swinging parol over a gift-wrapped lechon photo */}
        <div className="relative mx-auto hidden h-[340px] w-full max-w-[380px] md:block" aria-hidden>
          <div className="absolute left-1/2 top-0 -translate-x-1/2">
            <div className="pasko-glow absolute left-1/2 top-12 size-40 -translate-x-1/2 rounded-full bg-sun/30 blur-2xl" />
            {ny ? (
              <div className="relative size-40">
                <Firework size={150} color="#fae02c" duration={2.8} style={{ left: '50%', top: '50%' }} />
                <Firework size={100} color="#ff7a59" duration={3.4} delay={1.1} style={{ left: '20%', top: '30%' }} />
                <Firework size={90} color="#bbe347" duration={3.1} delay={2} style={{ left: '85%', top: '25%' }} />
              </div>
            ) : (
              <div className="pasko-swing relative" style={{ animationDuration: '4.5s' }}>
                <Parol size={104} />
              </div>
            )}
          </div>
          <div className="pasko-float absolute bottom-0 left-6 w-[78%] overflow-hidden rounded-[22px] bg-ground p-2 shadow-[0_24px_50px_-20px_rgba(0,0,0,.7)] ring-4 ring-sun/40" style={{ animationDuration: '7s' }}>
            <img src={asset(ny ? '/img/holiday/ny-promo.webp' : '/img/holiday/xmas-lechon.webp')} alt="" className="aspect-[16/10] w-full rounded-[16px] object-cover" />
            <span className="absolute inset-y-0 left-1/2 w-4 -translate-x-1/2 bg-chili/90" />
            <span className="absolute inset-x-0 top-1/2 h-4 -translate-y-1/2 bg-chili/90" />
            <span className="absolute left-1/2 top-1/2 size-9 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-[8px] bg-chili ring-4 ring-chili/40" />
          </div>
          <div className="pasko-swing absolute right-2 top-24" style={{ animationDuration: '3.6s' }}>
            <Bauble size={34} color="#c8321f" />
          </div>
          <div className="pasko-swing absolute left-0 top-36" style={{ animationDuration: '4.2s', animationDelay: '-1s' }}>
            <Bauble size={26} color="#1f7535" />
          </div>
          <div className="pasko-swing absolute right-10 top-4" style={{ animationDuration: '5s', animationDelay: '-2s' }}>
            <Bauble size={22} color="#fae02c" />
          </div>
        </div>

        <div className="md:col-span-2 md:max-w-2xl">
        <StepTitle n={1} id="xmas-step1" title="Pick your holiday" bisaya="Pilia kung Pasko o Bag-ong Tuig">
          Tap Christmas Eve or New Year's Eve. The menu and the slots below change to match the day you pick.
        </StepTitle>
        <div className="mt-4 grid gap-3 sm:grid-cols-2" role="radiogroup" aria-labelledby="xmas-step1">
          {dates.map((d, k) => {
            const on = d === date
            const di = dayInfo(d)
            return (
              <button
                key={d}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setPicked(d)}
                className={`relative cursor-pointer overflow-hidden rounded-[22px] p-4 pl-16 text-left transition-[background-color,transform,box-shadow] duration-200 active:scale-[0.98] ${on ? 'bg-sun text-ink shadow-[0_14px_34px_-12px_rgba(250,224,44,.7)]' : 'bg-white/10 text-white ring-1 ring-inset ring-white/20 hover:bg-white/16'}`}
              >
                <span className="absolute left-4 top-3">
                  <Bauble size={30} color={k % 2 ? '#1f7535' : '#c8321f'} />
                </span>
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
        <a href="#xmas-menu-h" className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-sun underline">
          See the {info.short} menu <ArrowDown size={14} weight="bold" />
        </a>
        </div>
      </section>

      {/* Rules */}
      <section className="mx-auto max-w-6xl px-4 md:px-8" aria-label="Holiday order rules">
        <ul className="relative grid gap-3 overflow-hidden rounded-[22px] bg-tag p-4 pt-6 text-ink shadow-[0_20px_40px_-26px_rgba(0,0,0,.6)] sm:grid-cols-2 md:p-5 md:pt-7 lg:grid-cols-4">
          <li aria-hidden className="absolute inset-x-0 top-0 h-2.5 bg-[repeating-linear-gradient(-45deg,#c8321f_0_12px,#fbfcc6_12px_24px)]" />
          <li className="flex gap-3">
            <Wallet size={26} weight="duotone" className="shrink-0 text-chili" />
            <span className="text-sm">
              <b className="block">Down payment</b>
              {canDown ? (
                data.settings.downpayment_min === data.settings.downpayment_min_bilao ? (
                  <>
                    At least <span className="num font-semibold">{peso(data.settings.downpayment_min)}</span> for any order. Pay by <b>GoTyme</b>.
                  </>
                ) : (
                  <>
                    At least <span className="num font-semibold">{peso(data.settings.downpayment_min)}</span>, or <span className="num font-semibold">{peso(data.settings.downpayment_min_bilao)}</span> for bilao orders. Pay by <b>GoTyme</b>.
                  </>
                )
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
            <Storefront size={26} weight="duotone" className="shrink-0 text-chili" />
            <span className="text-sm">
              <b className="block">Pick-up only</b>
              No delivery for holiday orders. Need a rider? Book your own with <b>Deliverthing</b> on Messenger.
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
      <section className="mx-auto max-w-6xl px-4 pb-10 pt-12 md:px-8" aria-labelledby="xmas-menu-h">
        <StepTitle n={2} title="Choose your food" bisaya="Pili sa inyong pagkaon">
          Add what you want to your table, then tap <b className="text-white">Order na</b> at the bottom to check out.
        </StepTitle>
        <div className="mt-5 flex items-end gap-3">
          <Bauble size={30} color="#c8321f" className="pasko-swing shrink-0" />
          <h2 id="xmas-menu-h" className="display scroll-mt-24 text-3xl font-extrabold text-white md:text-4xl">
            {info.long} menu <span className="text-sun">· {info.short}</span>
          </h2>
        </div>
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {CARDS.map((c) => {
            const pool = poolFor(c.pool)
            if (!pool) return null
            const pkg = c.packageId ? [...menu.packages, ...menu.holidayPackages].find((p) => p.id === c.packageId) : undefined
            if (c.kind === 'package' && !pkg) return null
            // A package sold on other holiday days only (the Christmas and New Year promos).
            if (pkg?.holidayDays?.length && !pkg.holidayDays.includes(date)) return null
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
      </section>

      <footer className="relative mt-6">
        <div className="mx-auto max-w-6xl px-4 pb-4 text-center md:px-8">
          <p className="pasko-script text-2xl text-sun md:text-3xl">
            <span className="whitespace-nowrap">Maayong Pasko ug</span> <span className="whitespace-nowrap">Malipayong Bag-ong Tuig</span>
          </p>
          <p className="mt-2 text-sm text-white/75">
            From Lenlyn and the Food Corner kitchen in Tabgas, Albuera.{' '}
            Want something from the regular menu on another day?{' '}
            <a href={asset('/')} className="font-semibold text-sun underline">
              See the full menu
            </a>
          </p>
        </div>
        <SnowyVillage />
        <div className="h-28 bg-[#e4edd2]" />
      </footer>

      <TableBar onOpen={() => setTableOpen(true)} />
      <TableSheet
        totalNote="Total with tupperware · pick-up only"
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
        onClose={() => {
          setCheckoutOpen(false)
          reload()
        }}
        onPlaced={reload}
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
  const opt = options.find((o) => o.id === size) ?? options[0]
  const full = left <= 0
  const price = pkg ? pkg.price : (opt?.price ?? 0)
  const needsBuilder = !!pkg && (pkg.groups.length > 0 || !!pkg.addOns?.length)

  const onAdd = () => {
    if (full) return
    if (pkg) return needsBuilder ? onBuild(pkg) : onAddPackage(pkg, imgRef.current)
    if (!opt) return
    add({ kind: card.kind === 'whole' ? 'lechon' : 'belly', refId: opt.id }, imgRef.current)
  }

  return (
    <article className={`group relative flex flex-col overflow-hidden rounded-[24px] bg-ground text-ink shadow-[0_24px_48px_-26px_rgba(0,0,0,.7)] ring-2 ring-sun/25 transition-[transform,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-[0_30px_60px_-24px_rgba(250,224,44,.35)] ${full && !inCart ? 'opacity-70' : ''}`}>
      <div ref={imgRef} className="relative aspect-[16/10] overflow-hidden">
        <img src={asset(card.img)} alt="" className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" loading="lazy" />
        <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-chili px-3 py-1 text-xs font-bold uppercase tracking-wide text-white shadow-md">
          <Gift size={13} weight="fill" /> Holiday
        </span>
        <span className="absolute -right-1 -top-1 drop-shadow-md" aria-hidden>
          <Bow />
        </span>
        {full && !inCart && <span className="absolute inset-0 grid place-items-center bg-ink/55 font-display text-2xl font-extrabold text-white">Fully booked</span>}
      </div>
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <h3 className="display text-xl font-extrabold leading-tight">{card.title}</h3>
          <p className="num display shrink-0 rounded-[10px] bg-chili px-2.5 py-1 text-xl font-extrabold text-white shadow-[0_6px_16px_-8px_rgba(200,50,31,.9)]">{peso(price)}</p>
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

/** The first question on the holiday link: Christmas Eve here, or the New Year page. */
function HolidayChooser({ christmasFull, onChoose }: { christmasFull: string[]; onChoose: (which: 'christmas' | 'newyear') => void }) {
  const first = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    first.current?.focus()
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [])
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-ink/70 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="chooser-h">
      <div className="w-full max-w-lg rounded-[26px] bg-ground p-5 text-ink shadow-[0_30px_80px_-20px_rgba(0,0,0,.7)] ring-4 ring-sun/40 md:p-7">
        <p className="pasko-script text-2xl text-chili">Maayong Pasko ug Malipayong Bag-ong Tuig</p>
        <h2 id="chooser-h" className="display mt-1 text-2xl font-extrabold leading-tight md:text-3xl">
          Which holiday are you ordering for?
        </h2>
        <p className="mt-1 text-sm text-ink-soft">Pilia kung Pasko o Bag-ong Tuig ang inyong order.</p>
        <div className="mt-5 grid gap-3">
          <button ref={first} type="button" onClick={() => onChoose('christmas')} className="cursor-pointer rounded-[18px] bg-white p-4 text-left ring-2 ring-inset ring-chili/30 transition-colors hover:ring-chili">
            <span className="flex items-center gap-3">
              <Bauble size={34} color="#c8321f" />
              <span>
                <span className="display block text-xl font-extrabold">Christmas Eve · Dec 24</span>
                <span className="block text-sm font-semibold text-ink-soft">Noche Buena</span>
              </span>
            </span>
            {christmasFull.length > 0 && (
              <span className="mt-2 block rounded-[10px] bg-chili/10 px-3 py-2 text-sm font-semibold text-chili">Fully booked: {christmasFull.join(', ')}</span>
            )}
          </button>
          <button type="button" onClick={() => onChoose('newyear')} className="cursor-pointer rounded-[18px] bg-[#0b2430] p-4 text-left text-white ring-2 ring-inset ring-sun/40 transition-colors hover:ring-sun">
            <span className="flex items-center gap-3">
              <Bauble size={34} color="#fae02c" />
              <span>
                <span className="display block text-xl font-extrabold">New Year's Eve · Dec 31</span>
                <span className="block text-sm font-semibold text-white/75">Media Noche · New Year Promo and more</span>
              </span>
            </span>
          </button>
        </div>
      </div>
    </div>
  )
}

/** A numbered step with its Bisaya line, guiding customers down the page. */
function StepTitle({ n, id, title, bisaya, children }: { n: number; id?: string; title: string; bisaya: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className="num display grid size-10 shrink-0 place-items-center rounded-full bg-chili text-lg font-extrabold text-white ring-4 ring-chili/25">{n}</span>
      <div>
        <p id={id} className="display text-xl font-extrabold text-white md:text-2xl">
          Step {n}: {title}
        </p>
        <p className="text-sm font-semibold text-sun">{bisaya}</p>
        <p className="mt-1 text-sm text-white/80">{children}</p>
      </div>
    </div>
  )
}

/** A ribbon bow for the card corners. */
function Bow() {
  return (
    <svg viewBox="0 0 64 48" width={56} height={42}>
      <path d="M32 22 C18 2 2 6 6 18 C9 28 24 26 32 22 Z" fill="#c8321f" />
      <path d="M32 22 C46 2 62 6 58 18 C55 28 40 26 32 22 Z" fill="#c8321f" />
      <path d="M30 24 L20 46 L27 42 L30 47 L33 26 Z M34 24 L44 46 L37 42 L34 47 L31 26 Z" fill="#a52816" />
      <circle cx="32" cy="22" r="6" fill="#e0412b" />
      <path d="M10 15 C14 10 22 11 28 19" stroke="#ff8a75" strokeWidth="2" fill="none" opacity=".6" />
    </svg>
  )
}

/** Loads the script font only on this page, so the regular site doesn't pay for it. */
function useScriptFont() {
  useEffect(() => {
    if (document.getElementById('pasko-font')) return
    const l = document.createElement('link')
    l.id = 'pasko-font'
    l.rel = 'stylesheet'
    l.href = 'https://fonts.googleapis.com/css2?family=Pacifico&display=swap'
    document.head.appendChild(l)
  }, [])
}

function Shell({ children, newYear = false }: { children: React.ReactNode; newYear?: boolean }) {
  useScriptFont()
  useEffect(() => {
    document.title = 'Christmas & New Year orders · Food Corner'
  }, [])
  return (
    <div className={`pasko relative min-h-dvh overflow-x-clip ${newYear ? 'bagong-tuig' : ''}`}>
      {newYear ? <NewYearSky /> : <ChristmasSky />}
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
      <Garland className="relative z-20 -mt-1" />
      <div className="relative">{children}</div>
    </div>
  )
}

function Closed({ text, newYear = false }: { text: string; newYear?: boolean }) {
  return (
    <Shell newYear={newYear}>
      <section className="mx-auto grid max-w-xl place-items-center px-4 py-24 text-center">
        <div className="pasko-swing">
          <Parol size={72} />
        </div>
        <p className="display mt-6 text-2xl font-extrabold text-white">{text}</p>
        <a href={asset('/')} className="mt-6 inline-flex h-12 items-center rounded-[14px] bg-sun px-5 font-semibold text-ink">
          See the full menu
        </a>
      </section>
    </Shell>
  )
}

export type { HolidayData }
