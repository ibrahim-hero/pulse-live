import { NextResponse } from 'next/server'
import { pool } from '@/lib/db'

// One-time bootstrap: creates the Pulse schema if it doesn't exist.
// Safe to call repeatedly (IF NOT EXISTS everywhere). GET /api/setup
const statements = [
  `CREATE TABLE IF NOT EXISTS monitors (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    url TEXT NOT NULL,
    method TEXT NOT NULL DEFAULT 'GET',
    interval_seconds INTEGER NOT NULL DEFAULT 60,
    expected_status INTEGER NOT NULL DEFAULT 200,
    slug TEXT NOT NULL UNIQUE,
    active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS checks (
    id BIGSERIAL PRIMARY KEY,
    monitor_id INTEGER NOT NULL,
    status_code INTEGER,
    response_time_ms INTEGER,
    ok BOOLEAN NOT NULL,
    error TEXT,
    checked_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS incidents (
    id SERIAL PRIMARY KEY,
    monitor_id INTEGER NOT NULL,
    started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    resolved_at TIMESTAMPTZ,
    cause TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS idx_checks_monitor_time ON checks (monitor_id, checked_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_incidents_monitor ON incidents (monitor_id, started_at DESC)`,
]

export async function GET() {
  try {
    for (const sql of statements) {
      await pool.query(sql)
    }
    const { rows } = await pool.query(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = 'public' AND table_name IN ('monitors','checks','incidents')
       ORDER BY table_name`,
    )
    return NextResponse.json({
      ok: true,
      tables: rows.map((r: { table_name: string }) => r.table_name),
    })
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Unknown error' },
      { status: 500 },
    )
  }
}
