/**
 * Pulse checker worker — runs as a dedicated Zerops service.
 *
 * Every WORKER_INTERVAL_MS (default 15s) it calls the app's
 * /api/worker/run endpoint over the Zerops private network, which
 * executes all monitor checks that are due. The endpoint is idempotent:
 * a monitor is only checked when its own interval has elapsed, so
 * overlapping ticks are harmless.
 *
 * Required env:
 *   APP_URL — internal URL of the web service, e.g. http://app:3000
 */

const APP_URL = process.env.APP_URL
const INTERVAL_MS = Number(process.env.WORKER_INTERVAL_MS ?? 15_000)

if (!APP_URL) {
  console.error('[worker] APP_URL env var is required (e.g. http://app:3000)')
  process.exit(1)
}

const endpoint = `${APP_URL.replace(/\/$/, '')}/api/worker/run`
console.log(`[worker] Pulse checker started — hitting ${endpoint} every ${INTERVAL_MS}ms`)

async function tick() {
  try {
    const res = await fetch(endpoint, { method: 'POST' })
    if (!res.ok) {
      console.error(`[worker] Run failed: HTTP ${res.status}`)
      return
    }
    const data = await res.json()
    if (data.checked > 0) {
      console.log(`[worker] Checked ${data.checked} monitor(s)`)
    }
  } catch (err) {
    console.error('[worker] Run error:', err instanceof Error ? err.message : err)
  }
}

await tick()
setInterval(tick, INTERVAL_MS)
