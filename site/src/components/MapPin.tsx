import { Crosshair, MapPin as PinIcon, Trash } from '@phosphor-icons/react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useEffect, useRef, useState } from 'react'

export interface Pin {
  lat: number
  lng: number
}

// Albuera town centre, near the kitchen in Tabgas: where the map opens before a pin is set.
const START: [number, number] = [10.9175, 124.6935]

const pinIcon = L.divIcon({
  className: '',
  html: `<svg width="36" height="48" viewBox="0 0 36 48" style="filter:drop-shadow(0 4px 6px rgba(0,0,0,.35))"><path d="M18 47C18 47 34 28.5 34 17A16 16 0 0 0 2 17C2 28.5 18 47 18 47Z" fill="#c8321f" stroke="#fff" stroke-width="2.5"/><circle cx="18" cy="17" r="6" fill="#fff"/></svg>`,
  iconSize: [36, 48],
  iconAnchor: [18, 47],
})

/**
 * A map where the customer drops a pin on the exact delivery spot: tap the map, drag the pin,
 * or use their phone's location. OpenStreetMap tiles, so no API key is needed.
 */
export default function MapPin({ value, onChange }: { value: Pin | null; onChange: (p: Pin | null) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const marker = useRef<L.Marker | null>(null)
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange
  const [locating, setLocating] = useState(false)
  const [note, setNote] = useState('')

  const place = (lat: number, lng: number, zoom?: number) => {
    const m = map.current
    if (!m) return
    const ll = L.latLng(lat, lng)
    if (!marker.current) {
      marker.current = L.marker(ll, { icon: pinIcon, draggable: true, autoPan: true }).addTo(m)
      marker.current.on('dragend', () => {
        const p = marker.current!.getLatLng()
        onChangeRef.current({ lat: +p.lat.toFixed(6), lng: +p.lng.toFixed(6) })
      })
    } else marker.current.setLatLng(ll)
    if (zoom) m.setView(ll, zoom)
    onChangeRef.current({ lat: +lat.toFixed(6), lng: +lng.toFixed(6) })
  }

  useEffect(() => {
    if (!box.current || map.current) return
    const m = L.map(box.current, { zoomControl: true, attributionControl: true }).setView(value ? [value.lat, value.lng] : START, value ? 17 : 13)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(m)
    m.on('click', (e: L.LeafletMouseEvent) => place(e.latlng.lat, e.latlng.lng))
    map.current = m
    if (value) place(value.lat, value.lng)
    // The map sits in a sheet that animates in; measure again once it has settled.
    const t = window.setTimeout(() => m.invalidateSize(), 450)
    return () => {
      window.clearTimeout(t)
      m.remove()
      map.current = null
      marker.current = null
    }
    // Set up once; later pin changes come from the map itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const locate = () => {
    if (!navigator.geolocation) return setNote("This phone can't share its location. Tap the map instead.")
    setLocating(true)
    setNote('')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false)
        place(pos.coords.latitude, pos.coords.longitude, 17)
      },
      () => {
        setLocating(false)
        setNote("We couldn't get your location. Allow location access, or tap the map to drop the pin.")
      },
      { enableHighAccuracy: true, timeout: 12000 },
    )
  }

  const clear = () => {
    marker.current?.remove()
    marker.current = null
    onChange(null)
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={locate} disabled={locating} className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-[10px] bg-leaf px-3 text-sm font-semibold text-white disabled:opacity-60">
          <Crosshair size={16} weight="bold" /> {locating ? 'Finding you…' : 'Use my current location'}
        </button>
        {value && (
          <button type="button" onClick={clear} className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-[10px] px-3 text-sm font-medium text-chili hover:bg-chili/10">
            <Trash size={16} weight="bold" /> Remove pin
          </button>
        )}
      </div>
      <div ref={box} className="relative z-0 mt-2 h-64 overflow-hidden rounded-[14px] ring-1 ring-inset ring-ink/15 md:h-72" role="application" aria-label="Map: tap to drop a pin on your delivery spot, then drag it to adjust" />
      <p className="mt-1.5 flex items-start gap-1.5 text-sm text-ink-soft">
        <PinIcon size={16} weight="fill" className="mt-0.5 shrink-0 text-chili" />
        {value ? 'Pin saved. Drag it to fine-tune the spot.' : 'Tap the map to drop a pin on your house, then drag it to the exact spot.'}
      </p>
      {note && <p className="mt-1 text-sm font-medium text-chili">{note}</p>}
    </div>
  )
}
