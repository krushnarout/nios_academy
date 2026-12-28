import { Suspense } from "react"
import type { Metadata } from "next"

import { DashboardError } from "@/components/dashboard/dashboard-error"
import { TableSkeleton } from "@/components/dashboard/dashboard-skeleton"
import { MessagesView } from "@/components/dashboard/messages-view"
import { siteConfig } from "@/config"
import { loadStudents } from "@/lib/load-students"

export const metadata: Metadata = { title: `WhatsApp · Admitted students · ${siteConfig.instituteName}` }

export default function MessagesStudentsPage() {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <Data />
    </Suspense>
  )
}

async function Data() {
  const res = await loadStudents()
  if (!res.ok) return <DashboardError error={res.error} />
  return <MessagesView students={res.data.students} page="students" />
}
