import { StatusPage } from '@/components/pulse/status-page'

export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  return (
    <main className="min-h-screen">
      <StatusPage slug={slug} />
    </main>
  )
}
