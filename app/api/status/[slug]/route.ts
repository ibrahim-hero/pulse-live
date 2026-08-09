import { NextResponse } from 'next/server'
import { desc, eq, sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { checks, incidents, monitors } from '@/lib/db/schema'

export const dynamic = 'force-dynamic'

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params

  const [monitor] = await db
    .select()
    .from(monitors)
    .where(eq(monitors.slug, slug))
    .limit(1)
  if (!monitor) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const recentChecks = await db
    .select({
      ok: checks.ok,
      statusCode: checks.statusCode,
      responseTimeMs: checks.responseTimeMs,
      checkedAt: checks.checkedAt,
    })
    .from(checks)
    .where(eq(checks.monitorId, monitor.id))
    .orderBy(desc(checks.checkedAt))
    .limit(90)

  const uptimeResult = await db.execute(sql`
    SELECT
      ROUND(AVG(CASE WHEN ok THEN 100.0 ELSE 0.0 END) FILTER (
        WHERE checked_at > now() - interval '24 hours')::numeric, 2) AS "uptime24h",
      ROUND(AVG(CASE WHEN ok THEN 100.0 ELSE 0.0 END) FILTER (
        WHERE checked_at > now() - interval '7 days')::numeric, 2) AS "uptime7d",
      ROUND(AVG(response_time_ms) FILTER (
        WHERE ok AND checked_at > now() - interval '24 hours')::numeric, 0) AS "avgResponseMs"
    FROM checks
    WHERE monitor_id = ${monitor.id}
  `)

  const recentIncidents = await db
    .select()
    .from(incidents)
    .where(eq(incidents.monitorId, monitor.id))
    .orderBy(desc(incidents.startedAt))
    .limit(5)

  const latest = recentChecks[0] ?? null

  return NextResponse.json({
    monitor: {
      name: monitor.name,
      slug: monitor.slug,
      active: monitor.active,
      intervalSeconds: monitor.intervalSeconds,
    },
    currentStatus: latest ? (latest.ok ? 'up' : 'down') : 'unknown',
    lastCheckedAt: latest?.checkedAt ?? null,
    stats: uptimeResult.rows[0] ?? {},
    checks: [...recentChecks].reverse(),
    incidents: recentIncidents,
  })
}
