import { and, eq, isNull, sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { checks, incidents, monitors, type Monitor } from '@/lib/db/schema'

const CHECK_TIMEOUT_MS = 10_000

interface PingResult {
  statusCode: number | null
  responseTimeMs: number
  error: string | null
}

async function ping(url: string, method: string): Promise<PingResult> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), CHECK_TIMEOUT_MS)
  const started = Date.now()
  try {
    const res = await fetch(url, {
      method,
      signal: controller.signal,
      redirect: 'follow',
      cache: 'no-store',
      headers: { 'User-Agent': 'Pulse-Monitor/1.0' },
    })
    return {
      statusCode: res.status,
      responseTimeMs: Date.now() - started,
      error: null,
    }
  } catch (err) {
    const message =
      err instanceof Error
        ? err.name === 'AbortError'
          ? `Timeout after ${CHECK_TIMEOUT_MS}ms`
          : err.message
        : 'Unknown error'
    return {
      statusCode: null,
      responseTimeMs: Date.now() - started,
      error: message,
    }
  } finally {
    clearTimeout(timer)
  }
}

async function checkMonitor(monitor: Monitor): Promise<void> {
  const result = await ping(monitor.url, monitor.method)
  const ok = result.statusCode === monitor.expectedStatus

  await db.insert(checks).values({
    monitorId: monitor.id,
    statusCode: result.statusCode,
    responseTimeMs: result.responseTimeMs,
    ok,
    error: result.error,
  })

  const [openIncident] = await db
    .select({ id: incidents.id })
    .from(incidents)
    .where(and(eq(incidents.monitorId, monitor.id), isNull(incidents.resolvedAt)))
    .limit(1)

  if (!ok && !openIncident) {
    await db.insert(incidents).values({
      monitorId: monitor.id,
      cause:
        result.error ??
        `Expected status ${monitor.expectedStatus}, got ${result.statusCode}`,
    })
  } else if (ok && openIncident) {
    await db
      .update(incidents)
      .set({ resolvedAt: new Date() })
      .where(eq(incidents.id, openIncident.id))
  }
}

/**
 * Runs checks for every active monitor whose last check is older than its
 * interval (or that has never been checked). Returns the number of monitors
 * checked. Safe to call from a cron worker or an API route.
 */
export async function runDueChecks(): Promise<number> {
  const due = await db.execute<Monitor & Record<string, unknown>>(sql`
    SELECT m.id, m.name, m.url, m.method,
           m.interval_seconds AS "intervalSeconds",
           m.expected_status AS "expectedStatus",
           m.slug, m.active, m.created_at AS "createdAt"
    FROM monitors m
    LEFT JOIN LATERAL (
      SELECT c.checked_at FROM checks c
      WHERE c.monitor_id = m.id
      ORDER BY c.checked_at DESC
      LIMIT 1
    ) lc ON true
    WHERE m.active = true
      AND (lc.checked_at IS NULL
           OR lc.checked_at <= now() - make_interval(secs => m.interval_seconds))
  `)

  const dueMonitors = due.rows as unknown as Monitor[]
  if (dueMonitors.length === 0) return 0

  const results = await Promise.allSettled(dueMonitors.map((m) => checkMonitor(m)))
  for (const [i, r] of results.entries()) {
    if (r.status === 'rejected') {
      console.error(
        `[pulse] check failed for monitor ${dueMonitors[i]?.id} (${dueMonitors[i]?.name}):`,
        r.reason instanceof Error ? r.reason.message : r.reason,
      )
    }
  }
  return dueMonitors.length
}

/** Detailed variant used by the worker endpoint for observability. */
export async function runDueChecksDetailed(): Promise<{
  checked: number
  failures: { id: number; name: string; error: string }[]
}> {
  const due = await db.execute<Monitor & Record<string, unknown>>(sql`
    SELECT m.id, m.name, m.url, m.method,
           m.interval_seconds AS "intervalSeconds",
           m.expected_status AS "expectedStatus",
           m.slug, m.active, m.created_at AS "createdAt"
    FROM monitors m
    LEFT JOIN LATERAL (
      SELECT c.checked_at FROM checks c
      WHERE c.monitor_id = m.id
      ORDER BY c.checked_at DESC
      LIMIT 1
    ) lc ON true
    WHERE m.active = true
      AND (lc.checked_at IS NULL
           OR lc.checked_at <= now() - make_interval(secs => m.interval_seconds))
  `)

  const dueMonitors = due.rows as unknown as Monitor[]
  if (dueMonitors.length === 0) return { checked: 0, failures: [] }

  const results = await Promise.allSettled(dueMonitors.map((m) => checkMonitor(m)))
  const failures: { id: number; name: string; error: string }[] = []
  for (const [i, r] of results.entries()) {
    if (r.status === 'rejected') {
      failures.push({
        id: dueMonitors[i].id,
        name: dueMonitors[i].name,
        error: r.reason instanceof Error ? r.reason.message : String(r.reason),
      })
    }
  }
  return { checked: dueMonitors.length, failures }
}
