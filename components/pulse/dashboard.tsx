'use client'

import useSWR from 'swr'
import { AddMonitorForm } from './add-monitor-form'
import { MonitorRow } from './monitor-row'
import { monitorStatus, type MonitorSummary } from './types'

const fetcher = (u: string) => fetch(u).then((r) => r.json())

export function Dashboard() {
  // In-preview scheduler: hitting the worker endpoint runs any due checks.
  // On Zerops, the dedicated worker service does this instead (both are safe:
  // runDueChecks only checks monitors whose interval has elapsed).
  useSWR('/api/worker/run', fetcher, {
    refreshInterval: 15_000,
    revalidateOnFocus: false,
  })

  const {
    data: monitors,
    mutate,
    isLoading,
  } = useSWR<MonitorSummary[]>('/api/monitors', fetcher, {
    refreshInterval: 5_000,
  })

  const list = Array.isArray(monitors) ? monitors : []
  const upCount = list.filter((m) => monitorStatus(m) === 'up').length
  const downCount = list.filter((m) => monitorStatus(m) === 'down').length

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="relative flex size-3">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-60" />
            <span className="relative inline-flex size-3 rounded-full bg-success" />
          </span>
          <h1 className="text-xl font-semibold tracking-tight">Pulse</h1>
          <span className="font-mono text-xs text-muted-foreground">uptime monitoring</span>
        </div>
        <div className="flex items-center gap-4 font-mono text-xs">
          <span className="text-success">{upCount} up</span>
          <span className={downCount > 0 ? 'text-destructive' : 'text-muted-foreground'}>
            {downCount} down
          </span>
        </div>
      </header>

      <AddMonitorForm onAdded={() => mutate()} />

      {isLoading && list.length === 0 ? (
        <p className="py-12 text-center font-mono text-sm text-muted-foreground">
          Loading monitors…
        </p>
      ) : list.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border py-16 text-center">
          <p className="text-sm text-muted-foreground">
            No monitors yet. Add your first endpoint above.
          </p>
        </div>
      ) : (
        <ul className="flex flex-col gap-2" aria-label="Monitors">
          {list.map((m) => (
            <MonitorRow key={m.id} monitor={m} onChanged={() => mutate()} />
          ))}
        </ul>
      )}

      <footer className="border-t border-border pt-4">
        <p className="font-mono text-xs text-muted-foreground">
          Checks run automatically. Live data refreshes every 5s.
        </p>
      </footer>
    </div>
  )
}
