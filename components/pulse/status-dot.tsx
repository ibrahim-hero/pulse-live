import { cn } from '@/lib/utils'
import type { MonitorStatus } from './types'

const STATUS_STYLES: Record<MonitorStatus, string> = {
  up: 'bg-success pulse-up',
  degraded: 'bg-warning pulse-up',
  down: 'bg-destructive pulse-alarm',
  paused: 'bg-muted-foreground',
  pending: 'bg-muted-foreground/50',
}

export const STATUS_LABELS: Record<MonitorStatus, string> = {
  up: 'Operational',
  degraded: 'Degraded',
  down: 'Down',
  paused: 'Paused',
  pending: 'Pending first check',
}

export function StatusDot({
  status,
  className,
}: {
  status: MonitorStatus
  className?: string
}) {
  return (
    <span
      role="img"
      aria-label={STATUS_LABELS[status]}
      className={cn('inline-block size-2.5 shrink-0 rounded-full', STATUS_STYLES[status], className)}
    />
  )
}
