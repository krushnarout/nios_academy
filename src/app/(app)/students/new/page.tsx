import { Suspense } from "react"
import type { Metadata } from "next"

import { AddStudentView } from "@/components/dashboard/add-student-view"
import { DashboardError } from "@/components/dashboard/dashboard-error"
import { FormSkeleton } from "@/components/dashboard/dashboard-skeleton"
import { siteConfig } from "@/config"
import { loadStudents } from "@/lib/load-students"

export const metadata: Metadata = { title: `Add student · ${siteConfig.instituteName}` }

export default function AddStudentPage() {
  return (
    <Suspense fallback={<FormSkeleton />}>
      <AddStudentData />
    </Suspense>
  )
}

/** Loads existing students for course suggestions and the duplicate-admission warning. */
async function AddStudentData() {
  const res = await loadStudents()
  if (!res.ok) return <DashboardError error={res.error} />
  return <AddStudentView {...res.data} />
}
