'use client'

import { useEffect, useRef, useState } from 'react'
import { monitorStatus, type MonitorSummary } from './types'

/**
 * Plays a two-tone siren via Web Audio whenever a monitor transitions to
 * "down". Tracks previous statuses so it only fires on NEW failures, not on
 * every poll while something stays down.
 */
export function useAlarm(monitors: MonitorSummary[]) {
  const [soundOn, setSoundOn] = useState(true)
  const prevStatuses = useRef<Map<number, string>>(new Map())
  const ctxRef = useRef<AudioContext | null>(null)

  useEffect(() => {
    if (monitors.length === 0) return

    const prev = prevStatuses.current
    const next = new Map<number, string>()
    let newFailure = false

    for (const m of monitors) {
      const status = monitorStatus(m)
      next.set(m.id, status)
      const before = prev.get(m.id)
      // Alarm only when a monitor we've seen before flips into "down".
      if (status === 'down' && before !== undefined && before !== 'down') {
        newFailure = true
      }
    }
    prevStatuses.current = next

    if (newFailure && soundOn) {
      playSiren(ctxRef)
    }
  }, [monitors, soundOn])

  return { soundOn, setSoundOn }
}

function playSiren(ctxRef: React.MutableRefObject<AudioContext | null>) {
  try {
    if (!ctxRef.current) {
      ctxRef.current = new AudioContext()
    }
    const ctx = ctxRef.current
    // Browsers suspend AudioContext until a user gesture; resume defensively.
    if (ctx.state === 'suspended') void ctx.resume()

    const now = ctx.currentTime
    // Two-tone alert: high-low-high-low, ~1.2s total.
    const tones = [880, 587, 880, 587]
    tones.forEach((freq, i) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'square'
      osc.frequency.value = freq
      const start = now + i * 0.3
      gain.gain.setValueAtTime(0.0001, start)
      gain.gain.exponentialRampToValueAtTime(0.08, start + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.28)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(start)
      osc.stop(start + 0.3)
    })
  } catch {
    // Audio unavailable (no user gesture yet / unsupported) — fail silently.
  }
}
