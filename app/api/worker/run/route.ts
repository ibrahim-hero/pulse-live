import { NextResponse } from 'next/server'
import { runDueChecks } from '@/lib/checker'

export const dynamic = 'force-dynamic'

/**
 * Executes all due monitor checks.
 * - In the v0 preview, the dashboard polls this endpoint as an in-process scheduler.
 * - On Zerops, the dedicated worker service calls this endpoint on an interval.
 */
export async function POST() {
  const checked = await runDueChecks()
  return NextResponse.json({ checked })
}

export async function GET() {
  const checked = await runDueChecks()
  return NextResponse.json({ checked })
}
