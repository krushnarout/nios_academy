import { Suspense } from "react"
import type { Metadata } from "next"

import { DashboardError } from "@/components/dashboard/dashboard-error"
import { TableSkeleton } from "@/components/dashboard/dashboard-skeleton"
import { StudentsView } from "@/components/dashboard/students-view"
import { siteConfig } from "@/config"
import { loadStudents } from "@/lib/load-students"

export const metadata: Metadata = { title: `Students · ${siteConfig.instituteName}` }

export default function StudentsPage() {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <StudentsData />
    </Suspense>
  )
}

async function StudentsData() {
  const res = await loadStudents()
  if (!res.ok) return <DashboardError error={res.error} />
  return <StudentsView {...res.data} />
}
