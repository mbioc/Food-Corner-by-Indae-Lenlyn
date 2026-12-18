// POST /api/order-failed: the checkout reports a send that never got through, so we can see why.
// No customer details are kept: only the checkout code, the error, the phone's browser and the size sent.

import { db, route } from '../server/supabase.mjs'

const clean = (v, max) => (typeof v === 'string' ? v.slice(0, max) : null)

export const POST = route(async (request) => {
  const d = await request.json().catch(() => ({}))
  await db.insert('order_send_failures', {
    client_ref: clean(d.clientRef, 64),
    status: Number.isInteger(d.status) ? d.status : null,
    message: clean(d.message, 300),
    attempts: Number.isInteger(d.attempts) ? d.attempts : null,
    user_agent: clean(request.headers.get('user-agent'), 300),
    bytes: Number.isInteger(d.bytes) ? d.bytes : null,
    holiday: d.holiday === true,
  })
  return Response.json({ ok: true })
})
