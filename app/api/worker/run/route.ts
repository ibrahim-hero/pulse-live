import { NextResponse } from 'next/server'
import { runDueChecksDetailed } from '@/lib/checker'

export const dynamic = 'force-dynamic'

/**
 * Executes all due monitor checks.
 * - In the v0 preview, the dashboard polls this endpoint as an in-process scheduler.
 * - On Zerops, the dedicated worker service calls this endpoint on an interval.
 */
export async function POST() {
  const result = await runDueChecksDetailed()
  return NextResponse.json(result)
}

export async function GET() {
  const result = await runDueChecksDetailed()
  return NextResponse.json(result)
}
