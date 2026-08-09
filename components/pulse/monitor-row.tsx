'use client'

import { useState } from 'react'
import Link from 'next/link'
import useSWR from 'swr'
import { Button } from '@/components/ui/button'
import { ResponseChart } from './response-chart'
import { StatusDot, STATUS_LABELS } from './status-dot'
import {
  monitorStatus,
  type CheckPoint,
  type IncidentInfo,
  type MonitorSummary,
} from './types'

const fetcher = (u: string) => fetch(u).then((r) => r.json())

interface MonitorDetail {
  checks: CheckPoint[]
  incidents: IncidentInfo[]
}

export function MonitorRow({
  monitor,
  onChanged,
}: {
  monitor: MonitorSummary
  onChanged: () => void
}) {
  const [expanded, setExpanded] = useState(false)
  const status = monitorStatus(monitor)

  const { data: detail } = useSWR<MonitorDetail>(
    expanded ? `/api/monitors/${monitor.id}` : null,
    fetcher,
    { refreshInterval: expanded ? 10_000 : 0 },
  )

  async function toggleActive() {
    await fetch(`/api/monitors/${monitor.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ active: !monitor.active }),
    })
    onChanged()
  }

  async function remove() {
    if (!window.confirm(`Delete monitor "${monitor.name}" and all its history?`)) return
    await fetch(`/api/monitors/${monitor.id}`, { method: 'DELETE' })
    onChanged()
  }

  return (
    <li className={`glass rounded-2xl ${status === 'down' ? 'alarm-border' : ''}`}>
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="flex w-full items-center gap-4 px-4 py-3 text-left"
      >
        <StatusDot status={status} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{monitor.name}</p>
          <p className="truncate font-mono text-xs text-muted-foreground">{monitor.url}</p>
        </div>
        <div className="hidden items-center gap-6 font-mono text-xs text-muted-foreground sm:flex">
          <span className="w-20 text-right">
            {monitor.lastResponseTimeMs != null ? `${monitor.lastResponseTimeMs} ms` : '—'}
          </span>
          <span className="w-16 text-right">
            {monitor.uptime24h != null ? `${monitor.uptime24h}%` : '—'}
          </span>
          <span className="w-14 text-right">{monitor.intervalSeconds}s</span>
        </div>
        <span
          className={`font-mono text-xs ${
            status === 'up'
              ? 'text-success'
              : status === 'down'
                ? 'text-destructive'
                : status === 'degraded'
                  ? 'text-warning'
                  : 'text-muted-foreground'
          }`}
        >
          {STATUS_LABELS[status]}
        </span>
      </button>

      {expanded && (
        <div className="flex flex-col gap-4 border-t border-border px-4 py-4">
          <ResponseChart checks={detail?.checks ?? []} />

          {detail?.incidents && detail.incidents.length > 0 && (
            <div>
              <h3 className="mb-2 font-mono text-xs uppercase tracking-wide text-muted-foreground">
                Recent incidents
              </h3>
              <ul className="flex flex-col gap-1.5">
                {detail.incidents.map((inc) => (
                  <li key={inc.id} className="flex items-center gap-2 text-xs">
                    <span
                      className={`size-1.5 rounded-full ${
                        inc.resolvedAt ? 'bg-muted-foreground' : 'bg-destructive'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="font-mono text-muted-foreground">
                      {new Date(inc.startedAt).toLocaleString()}
                    </span>
                    <span className="truncate">{inc.cause ?? 'Unknown cause'}</span>
                    <span className="ml-auto font-mono text-muted-foreground">
                      {inc.resolvedAt ? 'resolved' : 'ongoing'}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              nativeButton={false}
              render={<Link href={`/status/${monitor.slug}`} />}
            >
              Public status page
            </Button>
            <Button size="sm" variant="ghost" onClick={toggleActive}>
              {monitor.active ? 'Pause' : 'Resume'}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="text-destructive hover:text-destructive"
              onClick={remove}
            >
              Delete
            </Button>
          </div>
        </div>
      )}
    </li>
  )
}
