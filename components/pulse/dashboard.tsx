'use client'

import useSWR from 'swr'
import { Button } from '@/components/ui/button'
import { AddMonitorForm } from './add-monitor-form'
import { MonitorRow } from './monitor-row'
import { useAlarm } from './use-alarm'
import { bySeverity, monitorStatus, type MonitorSummary } from './types'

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
  const sorted = [...list].sort(bySeverity)

  const upCount = list.filter((m) => monitorStatus(m) === 'up').length
  const degradedCount = list.filter((m) => monitorStatus(m) === 'degraded').length
  const downCount = list.filter((m) => monitorStatus(m) === 'down').length
  const responseTimes = list
    .map((m) => m.lastResponseTimeMs)
    .filter((v): v is number => v != null)
  const avgMs =
    responseTimes.length > 0
      ? Math.round(responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length)
      : null

  const { soundOn, setSoundOn } = useAlarm(list)

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="relative flex size-3">
            <span
              className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-60 ${
                downCount > 0 ? 'bg-destructive' : 'bg-success'
              }`}
            />
            <span
              className={`relative inline-flex size-3 rounded-full ${
                downCount > 0 ? 'bg-destructive' : 'bg-success'
              }`}
            />
          </span>
          <h1 className="text-xl font-semibold tracking-tight">Pulse</h1>
          <span className="font-mono text-xs text-muted-foreground">uptime monitoring</span>
        </div>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => setSoundOn(!soundOn)}
          aria-pressed={soundOn}
          className="font-mono text-xs"
        >
          {soundOn ? 'Alarm: on' : 'Alarm: off'}
        </Button>
      </header>

      {downCount > 0 && (
        <div
          role="alert"
          className="alarm-border glass flex items-center gap-3 rounded-2xl border px-4 py-3"
        >
          <span className="relative flex size-2.5 shrink-0">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-destructive opacity-70" />
            <span className="relative inline-flex size-2.5 rounded-full bg-destructive" />
          </span>
          <p className="text-sm font-medium text-destructive">
            {downCount} {downCount === 1 ? 'monitor is' : 'monitors are'} down
          </p>
          <p className="ml-auto font-mono text-xs text-muted-foreground">
            sorted by threat level
          </p>
        </div>
      )}

      <section aria-label="Fleet summary" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="glass-subtle rounded-2xl px-4 py-3">
          <p className="font-mono text-xs text-muted-foreground">Operational</p>
          <p className="font-mono text-lg font-semibold text-success">{upCount}</p>
        </div>
        <div className="glass-subtle rounded-2xl px-4 py-3">
          <p className="font-mono text-xs text-muted-foreground">Degraded</p>
          <p
            className={`font-mono text-lg font-semibold ${
              degradedCount > 0 ? 'text-warning' : 'text-muted-foreground'
            }`}
          >
            {degradedCount}
          </p>
        </div>
        <div className="glass-subtle rounded-2xl px-4 py-3">
          <p className="font-mono text-xs text-muted-foreground">Down</p>
          <p
            className={`font-mono text-lg font-semibold ${
              downCount > 0 ? 'text-destructive' : 'text-muted-foreground'
            }`}
          >
            {downCount}
          </p>
        </div>
        <div className="glass-subtle rounded-2xl px-4 py-3">
          <p className="font-mono text-xs text-muted-foreground">Avg response</p>
          <p className="font-mono text-lg font-semibold">
            {avgMs != null ? `${avgMs} ms` : '—'}
          </p>
        </div>
      </section>

      <AddMonitorForm onAdded={() => mutate()} />

      {isLoading && list.length === 0 ? (
        <p className="py-12 text-center font-mono text-sm text-muted-foreground">
          Loading monitors…
        </p>
      ) : list.length === 0 ? (
        <div className="glass-subtle rounded-2xl py-16 text-center">
          <p className="text-sm text-muted-foreground">
            No monitors yet. Add your first endpoint above.
          </p>
        </div>
      ) : (
        <ul className="flex flex-col gap-2" aria-label="Monitors, most critical first">
          {sorted.map((m) => (
            <MonitorRow key={m.id} monitor={m} onChanged={() => mutate()} />
          ))}
        </ul>
      )}

      <footer className="border-t border-border pt-4">
        <p className="font-mono text-xs text-muted-foreground">
          Checks run automatically. Monitors auto-sort by threat level. Live data refreshes
          every 5s.
        </p>
      </footer>
    </div>
  )
}
