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

export type MonitorStatus = 'up' | 'down' | 'paused' | 'pending'

export function monitorStatus(m: MonitorSummary): MonitorStatus {
  if (!m.active) return 'paused'
  if (m.lastOk === null || m.lastOk === undefined) return 'pending'
  return m.lastOk ? 'up' : 'down'
}
