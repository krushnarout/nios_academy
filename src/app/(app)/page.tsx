import { Suspense } from "react"

import { DashboardError } from "@/components/dashboard/dashboard-error"
import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton"
import { Overview } from "@/components/dashboard/overview"
import { loadStudents } from "@/lib/load-students"

export default function OverviewPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <OverviewData />
    </Suspense>
  )
}

async function OverviewData() {
  const res = await loadStudents()
  if (!res.ok) return <DashboardError error={res.error} />
  return <Overview {...res.data} />
}
