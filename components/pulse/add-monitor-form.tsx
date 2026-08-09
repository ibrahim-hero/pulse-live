'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'

const inputClass =
  'glass-subtle w-full rounded-xl px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/60'

export function AddMonitorForm({ onAdded }: { onAdded: () => void }) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [url, setUrl] = useState('')
  const [intervalSeconds, setIntervalSeconds] = useState('60')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      const res = await fetch('/api/monitors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          url,
          intervalSeconds: Number(intervalSeconds),
        }),
      })
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null
        setError(data?.error ?? 'Failed to create monitor')
        return
      }
      setName('')
      setUrl('')
      setIntervalSeconds('60')
      setOpen(false)
      onAdded()
    } finally {
      setSubmitting(false)
    }
  }

  if (!open) {
    return (
      <Button onClick={() => setOpen(true)} size="sm" className="self-start rounded-full px-5">
        Add monitor
      </Button>
    )
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="glass flex w-full flex-col gap-3 rounded-2xl p-4"
    >
      <div className="flex flex-col gap-3 md:flex-row">
        <label className="flex flex-1 flex-col gap-1.5">
          <span className="text-xs font-mono uppercase tracking-wide text-muted-foreground">
            Name
          </span>
          <input
            className={inputClass}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Production API"
            maxLength={100}
            required
          />
        </label>
        <label className="flex flex-[2] flex-col gap-1.5">
          <span className="text-xs font-mono uppercase tracking-wide text-muted-foreground">
            URL
          </span>
          <input
            className={inputClass}
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://api.example.com/health"
            required
          />
        </label>
        <label className="flex flex-col gap-1.5 md:w-36">
          <span className="text-xs font-mono uppercase tracking-wide text-muted-foreground">
            Interval
          </span>
          <select
            className={inputClass}
            value={intervalSeconds}
            onChange={(e) => setIntervalSeconds(e.target.value)}
          >
            <option value="15">15 seconds</option>
            <option value="30">30 seconds</option>
            <option value="60">1 minute</option>
            <option value="300">5 minutes</option>
            <option value="900">15 minutes</option>
          </select>
        </label>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={submitting}>
          {submitting ? 'Creating…' : 'Create monitor'}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => {
            setOpen(false)
            setError(null)
          }}
        >
          Cancel
        </Button>
      </div>
    </form>
  )
}
