export interface MonitorSummary {
  id: number
  name: string
  url: string
  method: string
  intervalSeconds: number
  expectedStatus: number
  slug: string
  active: boolean
  createdAt: string
  lastOk: boolean | null
  lastStatusCode: number | null
  lastResponseTimeMs: number | null
  lastCheckedAt: string | null
  uptime24h: string | null
  hasOpenIncident: boolean
}

export interface CheckPoint {
  ok: boolean
  statusCode: number | null
  responseTimeMs: number | null
  checkedAt: string
}

export interface IncidentInfo {
  id: number
  monitorId: number
  startedAt: string
  resolvedAt: string | null
  cause: string | null
}

export type MonitorStatus = 'up' | 'degraded' | 'down' | 'paused' | 'pending'

/** Response slower than this (ms) counts as degraded even when the check passes. */
export const DEGRADED_THRESHOLD_MS = 2000

export function monitorStatus(m: MonitorSummary): MonitorStatus {
  if (!m.active) return 'paused'
  if (m.lastOk === null || m.lastOk === undefined) return 'pending'
  if (!m.lastOk) return 'down'
  if (m.lastResponseTimeMs != null && m.lastResponseTimeMs > DEGRADED_THRESHOLD_MS)
    return 'degraded'
  return 'up'
}

/** Lower rank = more dangerous. Used to sort the dashboard by threat level. */
const SEVERITY_RANK: Record<MonitorStatus, number> = {
  down: 0,
  degraded: 1,
  pending: 2,
  up: 3,
  paused: 4,
}

export function severityRank(m: MonitorSummary): number {
  return SEVERITY_RANK[monitorStatus(m)]
}

/** Sort: down first, then degraded; ties broken by slowest response, then name. */
export function bySeverity(a: MonitorSummary, b: MonitorSummary): number {
  const rank = severityRank(a) - severityRank(b)
  if (rank !== 0) return rank
  const rt = (b.lastResponseTimeMs ?? 0) - (a.lastResponseTimeMs ?? 0)
  if (rt !== 0) return rt
  return a.name.localeCompare(b.name)
}
