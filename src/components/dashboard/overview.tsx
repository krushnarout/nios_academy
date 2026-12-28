"use client"

import Link from "next/link"
import { InfoIcon, UserPlusIcon } from "lucide-react"

import { AdmissionsChart } from "@/components/dashboard/admissions-chart"
import { OpenSheetButton, PageHeader } from "@/components/dashboard/page-header"
import { StatsCards } from "@/components/dashboard/stats-cards"
import { TopDues } from "@/components/dashboard/top-dues"
import { useStudents } from "@/components/dashboard/use-students"
import { Button } from "@/components/ui/button"
import type { StudentsData } from "@/lib/load-students"

export function Overview({ students, mode, sheetUrl }: StudentsData) {
  const { list, markPaid } = useStudents(students)

  return (
    <div className="space-y-6">
      <PageHeader title="Overview" description="Admissions and pending fees at a glance.">
        <OpenSheetButton sheetUrl={sheetUrl} />
        <Button size="lg" asChild>
          <Link href="/students/new">
            <UserPlusIcon /> Add student
          </Link>
        </Button>
      </PageHeader>

      {mode === "local" && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-900 dark:text-amber-200">
          <InfoIcon className="mt-0.5 size-4 shrink-0" />
          <p>
            <span className="font-medium">Demo mode:</span> Google Sheets isn&apos;t connected yet, so records are saved in a
            local file on this computer. Follow <code className="rounded bg-amber-500/15 px-1">SETUP.md</code> to connect your
            sheet.
          </p>
        </div>
      )}

      <StatsCards students={list} />

      <div className="grid gap-6 lg:grid-cols-5">
        <AdmissionsChart students={list} className="lg:col-span-3" />
        <TopDues students={list} onMarkPaid={markPaid} className="lg:col-span-2" />
      </div>
    </div>
  )
}
