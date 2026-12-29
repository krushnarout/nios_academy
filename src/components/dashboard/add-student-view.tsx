"use client"

import { useCallback, useMemo, useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  ArrowRightIcon,
  CalendarIcon,
  ClipboardListIcon,
  GraduationCapIcon,
  IndianRupeeIcon,
  NotebookPenIcon,
  PhoneIcon,
  UserPlusIcon,
  UsersIcon,
  WalletIcon,
} from "lucide-react"
import { toast } from "sonner"

import { createStudent } from "@/app/actions"
import { PageHeader } from "@/components/dashboard/page-header"
import { StudentForm, type StudentFormValues } from "@/components/dashboard/student-form-dialog"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import type { StudentsData } from "@/lib/load-students"
import { formatDate, initials, todayISO } from "@/lib/format"
import { formatINR, type Student, type StudentInput } from "@/lib/student"
import { cn } from "@/lib/utils"

export function AddStudentView({ students }: StudentsData) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  // Changing the key clears the form for the next admission
  const [formKey, setFormKey] = useState(0)
  const [draft, setDraft] = useState<StudentFormValues | null>(null)
  const onValuesChange = useCallback((v: StudentFormValues) => setDraft(v), [])

  const courses = useMemo(
    () => [...new Set(students.map((s) => s.course).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [students]
  )

  const handleSubmit = (input: StudentInput) => {
    startTransition(async () => {
      const res = await createStudent(input)
      if (!res) return // session expired → redirected to /login
      if (!res.ok) {
        toast.error(res.error) // keep what was typed so nothing is lost
        return
      }
      toast.success(`${input.name} admitted`, {
        description: input.due > 0 ? `${formatINR(input.due)} due` : "Fees fully paid",
        action: { label: "View students", onClick: () => router.push("/students") },
      })
      setFormKey((k) => k + 1)
    })
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Add student" description="Fill in the details to admit a new student.">
        <Button variant="outline" size="lg" asChild>
          <Link href="/students">
            <UsersIcon /> All students
          </Link>
        </Button>
      </PageHeader>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <Card className="overflow-clip [--card-spacing:--spacing(6)]">
          <CardHeader className="border-b">
            <div className="flex items-center gap-3">
              <div className="grid size-10 place-items-center rounded-xl bg-gradient-to-br from-primary to-primary/70 text-primary-foreground shadow-sm">
                <UserPlusIcon className="size-5" />
              </div>
              <div>
                <CardTitle className="text-base">New admission</CardTitle>
                <CardDescription>The form clears after saving, so you can add the next student straight away.</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <StudentForm
              key={formKey}
              layout="page"
              student={null}
              courses={courses}
              existing={students}
              pending={pending}
              onSubmit={handleSubmit}
              onCancel={() => setFormKey((k) => k + 1)}
              onValuesChange={onValuesChange}
            />
          </CardContent>
        </Card>

        <div className="grid gap-6 md:grid-cols-2 xl:sticky xl:top-6 xl:grid-cols-1">
          <PreviewCard draft={draft} />
          <RecentCard students={students} />
        </div>
      </div>
    </div>
  )
}

/** Live preview of the admission being typed. */
function PreviewCard({ draft }: { draft: StudentFormValues | null }) {
  const name = draft?.name.trim() ?? ""
  const digits = draft?.phone.replace(/\D/g, "").slice(-10) ?? ""
  const total = Number(draft?.total || 0)
  const paid = Number(draft?.paid || 0)
  const due = Number(draft?.due || 0)
  const course = draft?.course.trim() ?? ""

  return (
    <Card>
      <CardHeader>
        <CardTitle>Preview</CardTitle>
        <CardDescription>How this admission will be saved</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center gap-3">
          <div
            className={cn(
              "grid size-12 shrink-0 place-items-center rounded-full text-sm font-semibold transition-colors",
              name ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
            )}
          >
            {name ? initials(name) : <UserPlusIcon className="size-5" />}
          </div>
          <div className="min-w-0">
            <p className={cn("truncate font-medium", !name && "text-muted-foreground")}>{name || "Student name"}</p>
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground tabular-nums">
              <PhoneIcon className="size-3.5" />
              {digits ? `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`.trim() : "Phone number"}
            </p>
          </div>
        </div>

        <dl className="grid gap-2.5 rounded-lg border bg-muted/30 p-3 text-sm">
          <Row icon={GraduationCapIcon} label="Course">
            {course ? <span className="font-medium">{course}</span> : <span className="text-muted-foreground">—</span>}
          </Row>
          <Row icon={CalendarIcon} label="Joined">
            {draft?.date ? formatDate(draft.date) : formatDate(todayISO())}
          </Row>
          {total > 0 && (
            <>
              <Row icon={IndianRupeeIcon} label="Total">
                <span className="tabular-nums">{formatINR(total)}</span>
              </Row>
              <Row icon={WalletIcon} label="Paid">
                <span className="tabular-nums">{formatINR(paid)}</span>
              </Row>
            </>
          )}
          <Row icon={ClipboardListIcon} label="Fees">
            {due > 0 ? (
              <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-semibold text-destructive tabular-nums">
                {formatINR(due)} due
              </span>
            ) : (
              <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                Fully paid
              </span>
            )}
          </Row>
        </dl>

        {draft?.remarks.trim() && (
          <div className="rounded-lg border border-dashed p-3 text-sm">
            <p className="mb-1 flex items-center gap-2 text-muted-foreground">
              <NotebookPenIcon className="size-4" /> Remarks
            </p>
            <p className="line-clamp-4 whitespace-pre-wrap break-words">{draft.remarks.trim()}</p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function Row({
  icon: Icon,
  label,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="flex items-center gap-2 text-muted-foreground">
        <Icon className="size-4" />
        {label}
      </dt>
      <dd className="truncate text-right">{children}</dd>
    </div>
  )
}

/** The last few students added, newest first. */
function RecentCard({ students }: { students: Student[] }) {
  const today = todayISO()
  const addedToday = students.filter((s) => s.createdAt.slice(0, 10) === today || s.date === today).length
  const recent = [...students].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5)

  return (
    <Card>
      <CardHeader>
        <CardTitle>Recently added</CardTitle>
        <CardDescription>
          {addedToday > 0 ? `${addedToday} admitted today` : "No admissions yet today"}
        </CardDescription>
        {recent.length > 0 && (
          <CardAction>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/students">
                View all <ArrowRightIcon />
              </Link>
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        {recent.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed py-8 text-center">
            <UsersIcon className="size-6 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">Your first admission will show up here.</p>
          </div>
        ) : (
          <ul className="-mx-2 grid gap-0.5">
            {recent.map((s) => (
              <li key={s.id} className="flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-muted/60">
                <div className="grid size-8 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                  {initials(s.name)}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{s.name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {s.course} · {formatDate(s.date)}
                  </p>
                </div>
                {s.due > 0 ? (
                  <span className="text-xs font-semibold text-destructive tabular-nums">{formatINR(s.due)}</span>
                ) : (
                  <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">Paid</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
