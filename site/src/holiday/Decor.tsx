import { useMemo, type CSSProperties } from 'react'

// Christmas illustration for the holiday page: falling snow, twinkling stars, swinging parols,
// chasing string lights and a snowy village. Everything loops forever on CSS transforms and opacity
// (cheap for phones) and stops for visitors who ask for reduced motion.

/** Small seeded random, so the snow lands in the same places on every visit. */
function seeded(seed: number) {
  let t = seed
  return () => {
    t = (t + 0x6d2b79f5) | 0
    let r = Math.imul(t ^ (t >>> 15), 1 | t)
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}

function Snowflake({ size }: { size: number }) {
  return (
    <svg viewBox="-10 -10 20 20" width={size} height={size}>
      <g stroke="#fff" strokeWidth="1.4" strokeLinecap="round" fill="none">
        {[0, 60, 120].map((a) => (
          <g key={a} transform={`rotate(${a})`}>
            <path d="M0 -9 V9" />
            <path d="M0 -6 L-2.6 -8.4 M0 -6 L2.6 -8.4 M0 6 L-2.6 8.4 M0 6 L2.6 8.4" />
          </g>
        ))}
      </g>
    </svg>
  )
}

/** The Filipino parol (Christmas star lantern) in brand gold and chili red. */
export function Parol({ size = 64, className = '', tone = 'gold' }: { size?: number; className?: string; tone?: 'gold' | 'red' }) {
  const [a, b] = tone === 'gold' ? ['#fae02c', '#c8321f'] : ['#c8321f', '#fae02c']
  return (
    <svg viewBox="0 0 100 140" width={size} height={size * 1.4} className={className} aria-hidden>
      <path d="M50 0 V10" stroke="#fbfcc6" strokeWidth="2" opacity=".6" />
      <polygon points="50,10 61,42 95,43 68,63 78,96 50,77 22,96 32,63 5,43 39,42" fill={a} stroke="#e9c80f" strokeWidth="2" />
      <polygon points="50,30 56,46 73,47 59,57 64,74 50,64 36,74 41,57 27,47 44,46" fill={b} opacity=".9" />
      <circle cx="50" cy="54" r="6.5" fill="#fbfcc6" />
      <path d="M40 94 C38 110 34 122 30 136 M50 82 C50 102 50 118 50 138 M60 94 C62 110 66 122 70 136" stroke={a} strokeWidth="3" fill="none" strokeLinecap="round" />
    </svg>
  )
}

/** The whole-page layer: snow, stars and drifting parols behind the content. */
export function ChristmasSky() {
  const { flakes, stars } = useMemo(() => {
    const r = seeded(24)
    const flakes = Array.from({ length: 46 }, (_, i) => {
      const big = i % 4 === 0
      return {
        left: r() * 100,
        size: big ? 9 + r() * 9 : 2 + r() * 4,
        big,
        fall: 9 + r() * 14,
        delay: -r() * 24,
        sway: 2.5 + r() * 3,
        opacity: big ? 0.55 + r() * 0.35 : 0.45 + r() * 0.5,
      }
    })
    const stars = Array.from({ length: 26 }, () => ({ left: r() * 100, top: r() * 70, size: 3 + r() * 5, dur: 2 + r() * 3, delay: -r() * 4 }))
    return { flakes, stars }
  }, [])

  return (
    <div className="pasko-anim pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden>
      {/* twinkling stars */}
      {stars.map((s, i) => (
        <span
          key={`s${i}`}
          className="pasko-star absolute"
          style={{ left: `${s.left}%`, top: `${s.top}%`, width: s.size, height: s.size, animationDuration: `${s.dur}s`, animationDelay: `${s.delay}s` }}
        />
      ))}
      {/* drifting parols at the edges */}
      <div className="pasko-swing absolute left-[3%] top-[18%] opacity-50" style={{ animationDuration: '5s' }}>
        <Parol size={34} tone="red" />
      </div>
      <div className="pasko-swing absolute right-[4%] top-[48%] opacity-40" style={{ animationDuration: '6.5s', animationDelay: '-2s' }}>
        <Parol size={28} />
      </div>
      <div className="pasko-swing absolute left-[6%] top-[72%] opacity-35" style={{ animationDuration: '7s', animationDelay: '-4s' }}>
        <Parol size={24} />
      </div>
      {/* falling snow */}
      {flakes.map((f, i) => (
        <span key={`f${i}`} className="pasko-fall absolute top-0" style={{ left: `${f.left}%`, animationDuration: `${f.fall}s`, animationDelay: `${f.delay}s` }}>
          <span className="pasko-sway block" style={{ animationDuration: `${f.sway}s`, opacity: f.opacity }}>
            {f.big ? <Snowflake size={f.size} /> : <span className="block rounded-full bg-white" style={{ width: f.size, height: f.size }} />}
          </span>
        </span>
      ))}
    </div>
  )
}

const BULBS = ['#c8321f', '#fae02c', '#bbe347', '#fbfcc6', '#ff7a59']

/** A sagging string of Christmas lights across the full width; the bulbs chase along it. */
export function Garland({ className = '' }: { className?: string }) {
  return (
    <div className={`pasko-anim pointer-events-none flex w-full overflow-hidden ${className}`} aria-hidden>
      {Array.from({ length: 24 }, (_, i) => {
        const c = BULBS[i % BULBS.length]
        return (
          <svg key={i} viewBox="0 0 110 46" width={110} height={46} className="shrink-0">
            <path d="M0 4 Q55 30 110 4" stroke="#14381f" strokeWidth="2.5" fill="none" />
            <path d="M0 4 Q55 30 110 4" stroke="#2e6b3d" strokeWidth="1" fill="none" />
            <rect x="51.5" y="14.5" width="7" height="6" rx="1.5" fill="#3b4a3a" />
            <g className="pasko-bulb" style={{ animationDelay: `${(i % 5) * 0.28}s` }}>
              <circle cx="55" cy="29" r="12" fill={c} opacity=".28" />
              <ellipse cx="55" cy="28" rx="6" ry="8.5" fill={c} />
              <ellipse cx="53" cy="25" rx="1.8" ry="3" fill="#fff" opacity=".7" />
            </g>
          </svg>
        )
      })}
    </div>
  )
}

/** A round Christmas ornament, for small accents. */
export function Bauble({ size = 28, color = '#c8321f', className = '' }: { size?: number; color?: string; className?: string }) {
  return (
    <svg viewBox="0 0 40 48" width={size} height={size * 1.2} className={className} aria-hidden>
      <path d="M20 0 V8" stroke="#fbfcc6" strokeWidth="1.5" opacity=".7" />
      <rect x="14" y="7" width="12" height="6" rx="1.5" fill="#e9c80f" />
      <circle cx="20" cy="29" r="17" fill={color} />
      <path d="M4 27 Q20 34 36 27" stroke="#fae02c" strokeWidth="2" fill="none" opacity=".8" />
      <circle cx="14" cy="22" r="4" fill="#fff" opacity=".35" />
    </svg>
  )
}

/** Snowy hills with pines, a bahay kubo with a lit window and a parol: the page's closing scene. */
export function SnowyVillage() {
  return (
    <svg viewBox="0 0 1440 260" preserveAspectRatio="xMidYMax slice" className="block h-[180px] w-full md:h-[260px]" aria-hidden>
      <defs>
        <linearGradient id="hill-far" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#e9f1d8" />
          <stop offset="1" stopColor="#c9d8b4" />
        </linearGradient>
        <linearGradient id="hill-near" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#e4edd2" />
        </linearGradient>
        <radialGradient id="window-glow">
          <stop offset="0" stopColor="#fae02c" stopOpacity=".9" />
          <stop offset="1" stopColor="#fae02c" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* far pines */}
      <g fill="#0f3f1e">
        {[60, 150, 230, 980, 1060, 1150, 1330, 1400].map((x, i) => (
          <polygon key={x} points={`${x},${110 - (i % 3) * 14} ${x - 26},${178} ${x + 26},${178}`} />
        ))}
      </g>
      <path d="M0 170 Q240 120 520 160 T1040 150 T1440 140 V260 H0 Z" fill="url(#hill-far)" opacity=".85" />
      {/* bahay kubo */}
      <g transform="translate(640 112)">
        <circle cx="62" cy="62" r="46" fill="url(#window-glow)" className="pasko-glow" />
        <rect x="18" y="58" width="92" height="56" fill="#6b4a2b" />
        <polygon points="0,62 64,10 128,62" fill="#8a6a3d" />
        <polygon points="-4,62 64,6 132,62 118,62 64,20 10,62" fill="#fff" opacity=".9" />
        <rect x="48" y="72" width="30" height="24" rx="2" fill="#fae02c" />
        <path d="M63 72 V96 M48 84 H78" stroke="#6b4a2b" strokeWidth="2" />
        <rect x="18" y="114" width="6" height="18" fill="#4a3320" />
        <rect x="104" y="114" width="6" height="18" fill="#4a3320" />
        <g transform="translate(55 -34)" className="pasko-swing" style={{ transformOrigin: '9px 0px' }}>
          <path d="M9 0 V-20" stroke="#fbfcc6" strokeWidth="1" opacity=".6" />
          <polygon points="9,0 11.5,6.5 18,6.8 13,10.8 15,17.5 9,13.6 3,17.5 5,10.8 0,6.8 6.5,6.5" fill="#fae02c" />
        </g>
      </g>
      {/* near pines with snow */}
      {[
        [210, 120],
        [300, 150],
        [1180, 130],
        [1270, 160],
      ].map(([x, h]) => (
        <g key={x}>
          <polygon points={`${x},${250 - h} ${x - 42},250 ${x + 42},250`} fill="#145327" />
          <polygon points={`${x},${250 - h} ${x - 15},${250 - h + 32} ${x + 15},${250 - h + 32}`} fill="#fff" />
          <circle cx={x - 12} cy={250 - h * 0.45} r="4" fill="#c8321f" />
          <circle cx={x + 14} cy={250 - h * 0.3} r="4" fill="#fae02c" />
        </g>
      ))}
      <path d="M0 220 Q300 180 640 226 T1440 206 V260 H0 Z" fill="url(#hill-near)" />
    </svg>
  )
}

/* ---------- New Year ---------- */

const FW_COLORS = ['#fae02c', '#bbe347', '#ff7a59', '#fbfcc6', '#c8321f', '#7fe0ff']

/** One firework: a trail rises, then sparks burst out and fade. Loops forever. */
export function Firework({ size = 140, color = '#fae02c', delay = 0, duration = 3.2, className = '', style }: { size?: number; color?: string; delay?: number; duration?: number; className?: string; style?: CSSProperties }) {
  const sparks = 14
  return (
    <span className={`ny-fw pointer-events-none absolute block ${className}`} style={{ width: size, height: size, ...style }} aria-hidden>
      <span className="ny-trail" style={{ background: color, animationDuration: `${duration}s`, animationDelay: `${delay}s` }} />
      {Array.from({ length: sparks }, (_, i) => (
        <span
          key={i}
          className="ny-spark"
          style={{ background: color, boxShadow: `0 0 8px ${color}`, ['--a' as string]: `${(360 / sparks) * i}deg`, ['--r' as string]: `${size / 2}px`, animationDuration: `${duration}s`, animationDelay: `${delay}s` }}
        />
      ))}
    </span>
  )
}

/** The New Year page layer: fireworks around the sky, falling confetti and twinkling stars. */
export function NewYearSky() {
  const { confetti, stars, bursts } = useMemo(() => {
    const r = seeded(2027)
    const confetti = Array.from({ length: 42 }, (_, i) => ({
      left: r() * 100,
      w: 5 + r() * 5,
      h: 8 + r() * 8,
      color: FW_COLORS[i % FW_COLORS.length],
      fall: 8 + r() * 10,
      delay: -r() * 18,
      sway: 1.6 + r() * 2.4,
      round: i % 5 === 0,
    }))
    const stars = Array.from({ length: 22 }, () => ({ left: r() * 100, top: r() * 60, size: 3 + r() * 4, dur: 2 + r() * 3, delay: -r() * 4 }))
    const bursts = Array.from({ length: 7 }, (_, i) => ({
      left: 6 + r() * 84,
      top: 6 + r() * 46,
      size: 90 + r() * 110,
      color: FW_COLORS[i % FW_COLORS.length],
      delay: r() * 5,
      duration: 3 + r() * 2.5,
    }))
    return { confetti, stars, bursts }
  }, [])

  return (
    <div className="pasko-anim pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden>
      {stars.map((s, i) => (
        <span key={`s${i}`} className="pasko-star absolute" style={{ left: `${s.left}%`, top: `${s.top}%`, width: s.size, height: s.size, animationDuration: `${s.dur}s`, animationDelay: `${s.delay}s` }} />
      ))}
      {bursts.map((b, i) => (
        <Firework key={`b${i}`} size={b.size} color={b.color} delay={b.delay} duration={b.duration} style={{ left: `${b.left}%`, top: `${b.top}%` }} />
      ))}
      {confetti.map((c, i) => (
        <span key={`c${i}`} className="pasko-fall absolute top-0" style={{ left: `${c.left}%`, animationDuration: `${c.fall}s`, animationDelay: `${c.delay}s` }}>
          <span className="ny-flutter block" style={{ animationDuration: `${c.sway}s`, width: c.w, height: c.round ? c.w : c.h, background: c.color, borderRadius: c.round ? 9999 : 2, opacity: 0.85 }} />
        </span>
      ))}
    </div>
  )
}
