'use client'

import useSWR from 'swr'
import { ResponseChart } from './response-chart'
import type { CheckPoint, IncidentInfo } from './types'

const fetcher = (u: string) => fetch(u).then((r) => r.json())

interface StatusData {
  monitor: { name: string; slug: string; active: boolean; intervalSeconds: number }
  currentStatus: 'up' | 'down' | 'unknown'
  lastCheckedAt: string | null
  stats: { uptime24h: string | null; uptime7d: string | null; avgResponseMs: string | null }
  checks: CheckPoint[]
  incidents: IncidentInfo[]
  error?: string
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-lg border border-border bg-card p-4">
      <span className="font-mono text-xs uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      <span className="text-2xl font-semibold tabular-nums">{value}</span>
    </div>
  )
}

export function StatusPage({ slug }: { slug: string }) {
  const { data, isLoading } = useSWR<StatusData>(`/api/status/${slug}`, fetcher, {
    refreshInterval: 10_000,
  })

  if (isLoading && !data) {
    return (
      <p className="py-24 text-center font-mono text-sm text-muted-foreground">Loading…</p>
    )
  }

  if (!data || data.error) {
    return (
      <p className="py-24 text-center font-mono text-sm text-muted-foreground">
        Status page not found.
      </p>
    )
  }

  const up = data.currentStatus === 'up'
  const unknown = data.currentStatus === 'unknown'

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-12">
      <header className="flex flex-col items-center gap-4 text-center">
        <span
          className={`inline-flex size-4 rounded-full ${
            unknown ? 'bg-muted-foreground' : up ? 'bg-success pulse-up' : 'bg-destructive'
          }`}
          aria-hidden="true"
        />
        <h1 className="text-3xl font-semibold tracking-tight text-balance">
          {data.monitor.name}
        </h1>
        <p
          className={`font-mono text-sm ${
            unknown ? 'text-muted-foreground' : up ? 'text-success' : 'text-destructive'
          }`}
        >
          {unknown
            ? 'Awaiting first check'
            : up
              ? 'All systems operational'
              : 'Experiencing an outage'}
        </p>
        {data.lastCheckedAt && (
          <p className="font-mono text-xs text-muted-foreground">
            Last checked {new Date(data.lastCheckedAt).toLocaleString()} · every{' '}
            {data.monitor.intervalSeconds}s
          </p>
        )}
      </header>

      <section aria-label="Uptime statistics" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat
          label="Uptime 24h"
          value={data.stats.uptime24h != null ? `${data.stats.uptime24h}%` : '—'}
        />
        <Stat
          label="Uptime 7d"
          value={data.stats.uptime7d != null ? `${data.stats.uptime7d}%` : '—'}
        />
        <Stat
          label="Avg response"
          value={data.stats.avgResponseMs != null ? `${data.stats.avgResponseMs} ms` : '—'}
        />
      </section>

      <section aria-label="Response times" className="rounded-lg border border-border bg-card p-4">
        <h2 className="mb-3 font-mono text-xs uppercase tracking-wide text-muted-foreground">
          Response time — last {data.checks.length} checks
        </h2>
        <ResponseChart checks={data.checks} />
      </section>

      <section aria-label="Incident history">
        <h2 className="mb-3 font-mono text-xs uppercase tracking-wide text-muted-foreground">
          Incident history
        </h2>
        {data.incidents.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            No incidents recorded.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {data.incidents.map((inc) => (
              <li
                key={inc.id}
                className="flex items-start gap-3 rounded-lg border border-border bg-card p-4"
              >
                <span
                  className={`mt-1 size-2 shrink-0 rounded-full ${
                    inc.resolvedAt ? 'bg-muted-foreground' : 'bg-destructive'
                  }`}
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm">{inc.cause ?? 'Unknown cause'}</p>
                  <p className="mt-1 font-mono text-xs text-muted-foreground">
                    {new Date(inc.startedAt).toLocaleString()}
                    {inc.resolvedAt
                      ? ` → resolved ${new Date(inc.resolvedAt).toLocaleString()}`
                      : ' → ongoing'}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <footer className="border-t border-border pt-4 text-center">
        <p className="font-mono text-xs text-muted-foreground">Powered by Pulse</p>
      </footer>
    </div>
  )
}
