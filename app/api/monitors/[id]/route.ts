import { NextResponse } from 'next/server'
import { desc, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { checks, incidents, monitors } from '@/lib/db/schema'

export const dynamic = 'force-dynamic'

function parseId(raw: string): number | null {
  const id = Number(raw)
  return Number.isInteger(id) && id > 0 ? id : null
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const id = parseId((await params).id)
  if (!id) return NextResponse.json({ error: 'Invalid id' }, { status: 400 })

  const [monitor] = await db.select().from(monitors).where(eq(monitors.id, id)).limit(1)
  if (!monitor) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const recentChecks = await db
    .select()
    .from(checks)
    .where(eq(checks.monitorId, id))
    .orderBy(desc(checks.checkedAt))
    .limit(60)

  const recentIncidents = await db
    .select()
    .from(incidents)
    .where(eq(incidents.monitorId, id))
    .orderBy(desc(incidents.startedAt))
    .limit(10)

  return NextResponse.json({
    monitor,
    checks: recentChecks.reverse(),
    incidents: recentIncidents,
  })
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const id = parseId((await params).id)
  if (!id) return NextResponse.json({ error: 'Invalid id' }, { status: 400 })

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const { active } = (body ?? {}) as { active?: boolean }
  if (typeof active !== 'boolean') {
    return NextResponse.json({ error: '"active" boolean is required' }, { status: 400 })
  }

  const [updated] = await db
    .update(monitors)
    .set({ active })
    .where(eq(monitors.id, id))
    .returning()

  if (!updated) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json(updated)
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const id = parseId((await params).id)
  if (!id) return NextResponse.json({ error: 'Invalid id' }, { status: 400 })

  await db.delete(checks).where(eq(checks.monitorId, id))
  await db.delete(incidents).where(eq(incidents.monitorId, id))
  const deleted = await db.delete(monitors).where(eq(monitors.id, id)).returning()

  if (deleted.length === 0) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }
  return NextResponse.json({ ok: true })
}
