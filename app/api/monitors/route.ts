import { NextResponse } from 'next/server'
import { sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { monitors } from '@/lib/db/schema'

export const dynamic = 'force-dynamic'

export async function GET() {
  const result = await db.execute(sql`
    SELECT m.id, m.name, m.url, m.method,
           m.interval_seconds AS "intervalSeconds",
           m.expected_status AS "expectedStatus",
           m.slug, m.active, m.created_at AS "createdAt",
           lc.ok AS "lastOk",
           lc.status_code AS "lastStatusCode",
           lc.response_time_ms AS "lastResponseTimeMs",
           lc.checked_at AS "lastCheckedAt",
           ROUND(u.uptime::numeric, 2) AS "uptime24h",
           EXISTS (
             SELECT 1 FROM incidents i
             WHERE i.monitor_id = m.id AND i.resolved_at IS NULL
           ) AS "hasOpenIncident"
    FROM monitors m
    LEFT JOIN LATERAL (
      SELECT c.ok, c.status_code, c.response_time_ms, c.checked_at
      FROM checks c
      WHERE c.monitor_id = m.id
      ORDER BY c.checked_at DESC
      LIMIT 1
    ) lc ON true
    LEFT JOIN LATERAL (
      SELECT AVG(CASE WHEN c.ok THEN 100.0 ELSE 0.0 END) AS uptime
      FROM checks c
      WHERE c.monitor_id = m.id
        AND c.checked_at > now() - interval '24 hours'
    ) u ON true
    ORDER BY m.created_at ASC
  `)
  return NextResponse.json(result.rows)
}

function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
  const suffix = Math.random().toString(36).slice(2, 8)
  return base ? `${base}-${suffix}` : suffix
}

export async function POST(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const { name, url, method, intervalSeconds, expectedStatus } = (body ?? {}) as {
    name?: string
    url?: string
    method?: string
    intervalSeconds?: number
    expectedStatus?: number
  }

  if (!name || typeof name !== 'string' || name.trim().length === 0 || name.length > 100) {
    return NextResponse.json({ error: 'Name is required (max 100 chars)' }, { status: 400 })
  }

  let parsedUrl: URL
  try {
    parsedUrl = new URL(url ?? '')
  } catch {
    return NextResponse.json({ error: 'Invalid URL' }, { status: 400 })
  }
  if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
    return NextResponse.json({ error: 'URL must be http or https' }, { status: 400 })
  }

  const safeMethod = method === 'HEAD' ? 'HEAD' : 'GET'

  const interval = Number(intervalSeconds ?? 60)
  if (!Number.isInteger(interval) || interval < 15 || interval > 3600) {
    return NextResponse.json(
      { error: 'Interval must be an integer between 15 and 3600 seconds' },
      { status: 400 },
    )
  }

  const expected = Number(expectedStatus ?? 200)
  if (!Number.isInteger(expected) || expected < 100 || expected > 599) {
    return NextResponse.json(
      { error: 'Expected status must be between 100 and 599' },
      { status: 400 },
    )
  }

  const [created] = await db
    .insert(monitors)
    .values({
      name: name.trim(),
      url: parsedUrl.toString(),
      method: safeMethod,
      intervalSeconds: interval,
      expectedStatus: expected,
      slug: slugify(name),
    })
    .returning()

  return NextResponse.json(created, { status: 201 })
}
