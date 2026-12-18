// POST /api/order: a customer places an order from the website.
// Prices are recomputed from the database, never trusted from the browser.

import { choiceError, DOWNPAYMENT_MIN, packagingLine, PICKUP_ID, peso, resolveLine, zoneFeeLabel } from '../site/src/shared/pricing.js'
import { holidayDownMin, slotsNeeded } from '../site/src/shared/holiday.js'
import { esc, page, sendEmail } from '../server/email.mjs'
import { loadMenu } from '../server/menu.mjs'
import { db, HttpError, route, storage } from '../server/supabase.mjs'

const MAX_PROOF_BYTES = 4 * 1024 * 1024
const PH_MOBILE = /^(\+?63|0)9\d{9}$/
const clean = (v, max = 300) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

function fmtDate(iso) {
  return new Date(`${iso}T00:00:00`).toLocaleDateString('en-PH', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })
}
function fmtTime(t) {
  if (!t) return 'pick-up time to confirm'
  const [h, m] = t.split(':').map(Number)
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`
}

export const POST = route(async (request) => {
  let data
  try {
    data = await request.json()
  } catch {
    throw new HttpError(400, 'Bad request.')
  }
  // One code per checkout: if a retried send arrives after the first one was saved, answer with that order.
  const clientRef = typeof data?.clientRef === 'string' && /^[A-Za-z0-9-]{8,64}$/.test(data.clientRef) ? data.clientRef : null
  if (clientRef) {
    const [prev] = await db.select('orders', `client_ref=eq.${clientRef}&select=id,subtotal,summary`)
    if (prev) return Response.json({ ok: true, orderId: prev.id, subtotal: prev.subtotal, emailed: true, summary: prev.summary, repeat: true })
  }
  const f = data?.form ?? {}
  const form = {
    name: clean(f.name, 120),
    mobile: clean(f.mobile, 20).replace(/[\s-]/g, ''),
    email: clean(f.email, 160),
    fbName: clean(f.fbName, 120),
    eventDate: clean(f.eventDate, 10),
    eventTime: clean(f.eventTime, 5),
    occasion: clean(f.occasion, 60),
    pax: null, // Lenlyn doesn't need the guest count, so the form no longer asks
    zone: clean(f.zone, 40),
    address: clean(f.address, 400),
    landmark: clean(f.landmark, 200),
    // Only a sensible Philippine spot counts as a pin.
    pin:
      Number.isFinite(Number(f.pin?.lat)) && Number.isFinite(Number(f.pin?.lng)) && Math.abs(Number(f.pin.lat) - 12) < 10 && Math.abs(Number(f.pin.lng) - 122) < 8
        ? { lat: Math.round(Number(f.pin.lat) * 1e6) / 1e6, lng: Math.round(Number(f.pin.lng) * 1e6) / 1e6 }
        : null,
    notes: clean(f.notes, 600),
    tupperware: f.tupperware === true,
    down: f.payPlan === 'down',
    downAmount: Math.round(Number(f.downAmount) || 0),
    payChannel: clean(f.payChannel, 40),
    reference: clean(f.reference, 80),
  }
  if (!form.name || !PH_MOBILE.test(form.mobile)) throw new HttpError(400, 'Name and a valid PH mobile number are required.')
  if (form.email && !/^\S+@\S+\.\S+$/.test(form.email)) throw new HttpError(400, 'That email looks incomplete.')
  if (!form.fbName) throw new HttpError(400, 'Please enter your Facebook name.')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(form.eventDate)) throw new HttpError(400, 'Pick a date.')
  const today = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10) // Asia/Manila
  if (form.eventDate < today) throw new HttpError(400, 'That date has passed.')

  // Christmas Eve / New Year's Eve. Regular orders are welcome on those days too; orders from the
  // holiday page (`holiday: true`) follow the holiday rules, and holiday items use up slots either way.
  const [hs] = await db.select('holiday_settings', 'id=eq.1&select=*').catch(() => [])
  const hSlots = hs?.enabled ? await db.rpc('holiday_slots').catch(() => []) : []
  const holidayDate = hSlots.some((p) => p.event_date === form.eventDate)
  const holiday = holidayDate && data?.holiday === true
  // A holiday day Lenlyn hasn't opened yet (New Year opens after Christmas fills up).
  if (holiday && hSlots.some((p) => p.event_date === form.eventDate && p.open === false))
    throw new HttpError(409, `Orders for ${new Date(`${form.eventDate}T00:00:00`).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })} aren't open yet. Please check back soon.`)
  // Holiday pick-ups are 4:00 to 6:00 PM; other days 8:00 AM to 6:00 PM.
  const [from, to] = holiday ? ['16:00', '18:00'] : ['08:00', '18:00']
  if (!/^\d{2}:\d{2}$/.test(form.eventTime)) throw new HttpError(400, 'Pick a date and time.')
  if (form.eventTime < from || form.eventTime > to) throw new HttpError(400, holiday ? 'Pick a pick-up time between 4:00 PM and 6:00 PM.' : 'Pick a time between 8:00 AM and 6:00 PM.')
  const hItems = holidayDate ? await db.select('holiday_items', 'select=*') : []

  if (!holiday) {
    const [blocked] = await db.select('blocked_dates', `day=eq.${form.eventDate}&select=day`)
    if (blocked) throw new HttpError(409, 'Lenlyn is fully booked on that date. Please pick another day.')
  }

  const menu = await loadMenu()
  const lines = Array.isArray(data?.lines) ? data.lines.slice(0, 40) : []
  if (!lines.length) throw new HttpError(400, 'Your table is empty.')
  const resolved = []
  for (const l of lines) {
    const err = choiceError(l, menu)
    if (err) throw new HttpError(409, err)
    const r = resolveLine(l, menu)
    if (!r) throw new HttpError(409, 'Something on your table is no longer available. Please review your order.')
    const pkg = l.kind === 'package' ? menu.packages.find((p) => p.id === l.refId) : null
    if (pkg?.holiday && !holidayDate) throw new HttpError(409, `${r.title} is only for Christmas Eve and New Year's Eve. Order it on the Christmas page.`)
    // Some holiday packages are for one day only (Christmas Promo on Dec 24, New Year Promo on Dec 31).
    if (pkg?.holidayDays?.length && !pkg.holidayDays.includes(form.eventDate))
      throw new HttpError(409, `${r.title} is only for ${pkg.holidayDays.map((d) => new Date(`${d}T00:00:00`).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })).join(' and ')}.`)
    resolved.push(r)
  }
  const dayLabel = new Date(`${form.eventDate}T00:00:00`).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })
  if (holidayDate) {
    for (const [pool, need] of Object.entries(slotsNeeded(lines, hItems))) {
      const p = hSlots.find((x) => x.event_date === form.eventDate && x.pool === pool)
      const left = p ? Math.max(0, p.slots - p.used) : 0
      if (need > left) throw new HttpError(409, left ? `Only ${left} ${left === 1 ? 'slot' : 'slots'} left for ${p.label} on ${dayLabel}.` : `${p?.label ?? 'That item'} is fully booked on ${dayLabel}.`)
    }
  }
  // Every website order comes in white tupperware, charged per 5 dishes.
  const pack = packagingLine(resolved)
  if (pack) resolved.push(pack)
  const subtotal = resolved.reduce((n, r) => n + r.total, 0)
  const PAY = { maribank: 'MariBank', pnb: 'PNB', gotyme: 'GoTyme' }
  form.payChannel = PAY[form.payChannel] ?? form.payChannel
  const [settings] = await db.select('settings', 'id=eq.1&select=*').catch(() => [])
  const minDown = holiday ? holidayDownMin(lines, hItems, hs) : Number(settings?.downpayment_min) || DOWNPAYMENT_MIN
  // Holiday balances are due by the pay-by day (Dec 20); after it, holiday orders are paid in full.
  const downAllowed = holiday ? today <= hs.pay_by : (settings?.allow_downpayment ?? true)
  const payByLabel = holiday ? new Date(`${hs.pay_by}T00:00:00`).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' }) : ''
  form.down = form.down && downAllowed && subtotal > minDown
  if (form.down && form.downAmount < minDown) throw new HttpError(400, `The down payment must be at least ${peso(minDown)}.`)
  // Paying the whole total (or more) is simply a full payment.
  if (form.down && form.downAmount >= subtotal) form.down = false
  const amountPaid = form.down ? form.downAmount : subtotal
  const pickupOnly = resolved.some((r) => r.pickupOnly)

  const zone = menu.zones.find((z) => z.id === form.zone)
  if (!zone) throw new HttpError(400, 'Choose delivery or pick-up.')
  if (pickupOnly && zone.id !== PICKUP_ID) throw new HttpError(400, 'Your order has a pick-up-only package.')
  if (zone.id !== PICKUP_ID && !form.address) throw new HttpError(400, 'We need the delivery address.')
  if (holiday && form.payChannel !== 'GoTyme') throw new HttpError(400, 'Holiday orders are paid by GoTyme only.')
  if (holiday && zone.id !== PICKUP_ID) throw new HttpError(400, 'Holiday orders are pick-up only. Book your own rider with Deliverthing if you need delivery.')

  // A customer whose phone can't upload may send the screenshot on Messenger instead.
  const m = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(data?.proof?.dataUrl ?? '')
  const proofLater = !m && data?.proofLater === true
  if (!m && !proofLater) throw new HttpError(400, 'Upload the screenshot of your payment.')
  const bytes = m ? Buffer.from(m[2], 'base64') : null
  if (bytes && bytes.length > MAX_PROOF_BYTES) throw new HttpError(413, 'Payment screenshot is too large.')

  const orderId = await db.rpc('next_order_id')
  const ext = m ? m[1].split('/')[1].replace('jpeg', 'jpg') : ''
  const proofPath = m ? `${form.eventDate.slice(0, 7)}/${orderId}.${ext}` : null
  if (m) await storage.upload('payment-proofs', proofPath, bytes, m[1])

  const items = resolved.map((r) => ({ kind: r.line.kind, refId: r.line.refId, choices: r.line.choices, addOns: r.line.addOns, addOnOptions: r.line.addOnOptions, option: r.line.option, title: r.title, detail: r.detail, qty: r.line.qty, unitPrice: r.unitPrice, total: r.total }))
  const summary = [
    `FOOD CORNER ORDER ${orderId}${holiday ? ` (${dayLabel} holiday order)` : ''}`,
    '',
    ...resolved.flatMap((r) => [`${r.line.qty} × ${r.title} — ${peso(r.total)}`, ...r.detail.map((d) => `   ${d}`)]),
    '',
    `Food total: ${peso(subtotal)}`,
    `${zone.id === PICKUP_ID ? 'Pick-up' : `Delivery (${zone.label})`}: ${zoneFeeLabel(zone)}${zone.id !== PICKUP_ID ? ' (to be confirmed)' : ''}`,
    `Paid ${peso(amountPaid)}${form.down ? ' (down payment)' : ''} via ${form.payChannel || '—'}${form.reference ? ` · Ref ${form.reference}` : ''}`,
    ...(proofLater ? ['Payment screenshot: NOT uploaded, customer will send it on Messenger'] : []),
    ...(form.down ? [`Balance: ${peso(subtotal - amountPaid)}, ${holiday ? `pay on or before ${payByLabel}` : 'due on pick-up or delivery'}`] : []),
    '',
    `When: ${fmtDate(form.eventDate)}, ${fmtTime(form.eventTime)}${form.occasion ? ` · ${form.occasion}` : ''}${form.pax ? ` · ${form.pax} pax` : ''}`,
    `Name: ${form.name}`,
    `Mobile: ${form.mobile}`,
    ...(form.email ? [`Email: ${form.email}`] : []),
    ...(form.fbName ? [`Facebook: ${form.fbName}`] : []),
    ...(zone.id !== PICKUP_ID ? [`Address: ${form.address}`, ...(form.landmark ? [`Landmark: ${form.landmark}`] : []), ...(form.pin ? [`Map pin: https://www.google.com/maps?q=${form.pin.lat},${form.pin.lng}`] : [])] : []),
    ...(form.notes ? [`Notes: ${form.notes}`] : []),
  ].join('\n')

  // Who gets the new-order email. The admin panel's setting wins; the OWNER_EMAIL env var is only a fallback.
  const [notify] = await db.select('notify_settings', 'id=eq.1&select=owner_emails').catch(() => [])
  const owners = (notify?.owner_emails || process.env.OWNER_EMAIL || '')
    .split(',')
    .map((e) => e.trim())
    .filter((e) => /^\S+@\S+\.\S+$/.test(e))

  try {
    await db.insert('orders', {
      id: orderId,
      customer_name: form.name,
      mobile: form.mobile,
      email: form.email || null,
      fb_name: form.fbName || null,
      event_date: form.eventDate,
      event_time: form.eventTime,
      occasion: form.occasion || null,
      pax: form.pax,
      zone_id: zone.id,
      zone_label: zone.label,
      address: form.address || null,
      landmark: form.landmark || null,
      pin_lat: zone.id !== PICKUP_ID && form.pin ? form.pin.lat : null,
      pin_lng: zone.id !== PICKUP_ID && form.pin ? form.pin.lng : null,
      notes: form.notes || null,
      pay_channel: form.payChannel || null,
      reference: form.reference || null,
      items,
      subtotal,
      delivery_fee: zone.id === PICKUP_ID ? 0 : zone.feeMin === zone.feeMax && !zone.quote ? zone.feeMin : null,
      amount_paid: amountPaid,
      proof_path: proofPath,
      client_ref: clientRef,
      summary,
    })
  } catch (err) {
    // Never lose an order quietly: email Lenlyn everything so she can add it by hand, then tell the customer.
    if (owners.length)
      await sendEmail({
        to: owners.map((email) => ({ email })),
        subject: `ORDER NOT SAVED ${orderId} · ${form.name} · please add it by hand`,
        html: page(`Order ${orderId} could not be saved`, `The website couldn't save this order, so it is <b>not in the admin panel</b>. Please add it as a walk-in and contact <b>${esc(form.name)}</b> at <a href="tel:${esc(form.mobile)}">${esc(form.mobile)}</a>.`, summary),
        text: `ORDER NOT SAVED: add it by hand.\n\n${summary}`,
        ...(m ? { attachment: [{ name: `${orderId}-payment.${ext}`, content: m[2] }] } : {}),
      }).catch(() => {})
    console.error('order insert failed', orderId, err)
    throw new HttpError(500, "We couldn't save your order online. Please send it to Lenlyn on Messenger with your payment screenshot.")
  }
  await db.insert('order_events', { order_id: orderId, status: 'pending', note: 'Order placed on the website', actor_name: form.name })

  let emailed = false
  if (owners.length) {
    emailed = await sendEmail({
      to: owners.map((email) => ({ email })),
      replyTo: form.email ? { email: form.email, name: form.name } : undefined,
      subject: `New order ${orderId} · ${form.name} · ${form.eventDate}`,
      html: page(
        `New order ${orderId}`,
        `From <b>${esc(form.name)}</b> · <a href="tel:${esc(form.mobile)}">${esc(form.mobile)}</a>. ${
          m ? 'Payment screenshot attached.' : '<b>No payment screenshot:</b> the customer could not upload it and will send it on Messenger.'
        } Open the admin panel to confirm it.`,
        summary,
      ),
      text: summary,
      ...(m ? { attachment: [{ name: `${orderId}-payment.${ext}`, content: m[2] }] } : {}),
    })
  }
  if (form.email) {
    await sendEmail({
      to: [{ email: form.email, name: form.name }],
      subject: `We got your order ${orderId} · Food Corner`,
      html: page(`Salamat, ${form.name}!`, `We received your order <b>${esc(orderId)}</b>. Lenlyn will check your payment and email you once it's confirmed.`, summary),
      text: summary,
    })
  }

  return Response.json({ ok: true, orderId, subtotal, emailed, summary })
})
