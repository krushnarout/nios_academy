"use client"

import { useEffect, useId, useMemo, useState } from "react"
import {
  AlertTriangleIcon,
  BookOpenIcon,
  CalendarIcon,
  CheckIcon,
  GraduationCapIcon,
  Loader2Icon,
  NotebookPenIcon,
  RotateCcwIcon,
  UserIcon,
} from "lucide-react"

import { Kbd } from "@/components/dashboard/kbd"

import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Textarea } from "@/components/ui/textarea"
import { dateToISO, formatDate, isoToDate, todayISO } from "@/lib/format"
import {
  fieldErrors,
  roundMoney,
  studentInputSchema,
  type Student,
  type StudentFieldErrors,
  type StudentInput,
} from "@/lib/student"
import { cn } from "@/lib/utils"

export function StudentFormDialog({
  open,
  onOpenChange,
  student,
  courses,
  existing,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  student: Student | null
  courses: string[]
  existing: Student[]
  onSubmit: (input: StudentInput) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{student ? "Edit student" : "New admission"}</DialogTitle>
          <DialogDescription>
            {student ? "Update the student's details. Changes are saved to the sheet." : "Fill in the details to admit a new student."}
          </DialogDescription>
        </DialogHeader>
        {/* key resets the form each time it opens */}
        {open && (
          <StudentForm
            key={student?.id ?? "new"}
            student={student}
            courses={courses}
            existing={existing}
            onSubmit={onSubmit}
            onCancel={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

export type StudentFormValues = {
  name: string
  phone: string
  course: string
  total: string
  paid: string
  due: string
  date: string
  remarks: string
}

type FeeKey = "total" | "paid" | "due"

const REMARKS_MAX = 500

export function StudentForm({
  student,
  courses,
  existing,
  onSubmit,
  onCancel,
  onValuesChange,
  layout = "dialog",
  pending = false,
}: {
  student: Student | null
  courses: string[]
  existing: Student[]
  onSubmit: (input: StudentInput) => void
  onCancel?: () => void
  /** Called whenever a field changes (used for the live preview on the Add student page) */
  onValuesChange?: (values: StudentFormValues) => void
  /** "page" shows grouped sections and larger fields for the full-page form */
  layout?: "dialog" | "page"
  pending?: boolean
}) {
  const uid = useId()
  const [values, setValues] = useState<StudentFormValues>(() => ({
    name: student?.name ?? "",
    phone: student?.phone ?? "",
    course: student?.course ?? "",
    total: student?.total ? String(student.total) : "",
    paid: student && (student.total || student.paid) ? String(student.paid) : "",
    due: student ? String(student.due) : "",
    date: student?.date ?? todayISO(),
    remarks: student?.remarks ?? "",
  }))
  const [errors, setErrors] = useState<StudentFieldErrors>({})
  // Which amount is worked out from the other two. Students saved with only a due keep it when a total is added.
  const [derived, setDerived] = useState<"paid" | "due">(student && !student.total && student.due > 0 ? "paid" : "due")
  const [dateOpen, setDateOpen] = useState(false)
  const page = layout === "page"
  const field = page ? "h-10" : undefined

  useEffect(() => {
    onValuesChange?.(values)
  }, [values, onValuesChange])

  const set = (key: keyof StudentFormValues, value: string) => {
    setValues((v) => ({ ...v, [key]: value }))
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }))
  }

  /** Keeps total = paid + due: changing one amount fills in the one the user didn't type. */
  const setFee = (key: FeeKey, value: string) => {
    const target = key === "total" ? derived : key === "paid" ? "due" : "paid"
    setDerived(target)
    setValues((v) => {
      const next = { ...v, [key]: value }
      const total = Number(next.total)
      if (total > 0) {
        const other = Number(target === "due" ? next.paid : next.due)
        if (Number.isFinite(other)) next[target] = String(Math.max(0, roundMoney(total - other)))
      } else if (key === "total") next[target] = ""
      return next
    })
    setErrors((e) => ({ ...e, total: undefined, paid: undefined, due: undefined }))
  }

  // Most-used courses first, as one-click shortcuts
  const popularCourses = useMemo(() => {
    const counts = new Map<string, number>()
    for (const s of existing) if (s.course) counts.set(s.course, (counts.get(s.course) ?? 0) + 1)
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 6).map(([c]) => c)
  }, [existing])

  const phoneDigits = values.phone.replace(/\D/g, "")
  const duplicate =
    phoneDigits.length === 10
      ? existing.find(
          (s) => s.id !== student?.id && s.phone === phoneDigits && s.course.toLowerCase() === values.course.trim().toLowerCase()
        )
      : undefined

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const parsed = studentInputSchema.safeParse({ ...values, total: values.total || 0, paid: values.paid || 0, due: values.due || 0 })
    if (!parsed.success) {
      const errs = fieldErrors(parsed.error)
      setErrors(errs)
      document.getElementById(`${uid}-${Object.keys(errs)[0]}`)?.focus()
      return
    }
    onSubmit(parsed.data)
  }

  const selectedDate = isoToDate(values.date)

  const nameField = (
    <Field id={`${uid}-name`} label="Student name" error={errors.name}>
      <div className="relative">
        <UserIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          id={`${uid}-name`}
          value={values.name}
          onChange={(e) => set("name", e.target.value)}
          placeholder="e.g. Rahul Sharma"
          autoComplete="off"
          autoFocus
          className={cn("pl-8", field)}
          aria-invalid={!!errors.name}
        />
      </div>
    </Field>
  )

  const phoneField = (
    <Field id={`${uid}-phone`} label="Phone number" error={errors.phone}>
      <div className="relative">
        <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-sm text-muted-foreground">+91</span>
        <Input
          id={`${uid}-phone`}
          value={values.phone}
          onChange={(e) => set("phone", e.target.value.replace(/[^\d\s+-]/g, "").slice(0, 15))}
          placeholder="98765 43210"
          inputMode="tel"
          autoComplete="off"
          className={cn("pl-10 tabular-nums", field)}
          aria-invalid={!!errors.phone}
        />
      </div>
    </Field>
  )

  const courseField = (
    <Field id={`${uid}-course`} label="Course" error={errors.course}>
      <div className="relative">
        <GraduationCapIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          id={`${uid}-course`}
          value={values.course}
          onChange={(e) => set("course", e.target.value)}
          placeholder="Type the course name"
          list={`${uid}-courses`}
          autoComplete="off"
          className={cn("pl-8", field)}
          aria-invalid={!!errors.course}
        />
      </div>
      <datalist id={`${uid}-courses`}>
        {courses.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
      {page && popularCourses.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="text-xs text-muted-foreground">Quick pick:</span>
          {popularCourses.map((c) => {
            const active = values.course.trim().toLowerCase() === c.toLowerCase()
            return (
              <button
                key={c}
                type="button"
                onClick={() => set("course", c)}
                aria-pressed={active}
                className={cn(
                  "rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground"
                )}
              >
                {c}
              </button>
            )
          })}
        </div>
      )}
    </Field>
  )

  const amountField = (key: FeeKey, label: string, hint?: string) => (
    <Field id={`${uid}-${key}`} label={label} error={errors[key]} hint={page ? hint : undefined}>
      <div className="relative">
        <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-sm text-muted-foreground">₹</span>
        <Input
          id={`${uid}-${key}`}
          value={values[key]}
          onChange={(e) => setFee(key, e.target.value.replace(/[^\d.]/g, ""))}
          placeholder="0"
          inputMode="decimal"
          autoComplete="off"
          className={cn("pl-6 tabular-nums", field)}
          aria-invalid={!!errors[key]}
        />
      </div>
    </Field>
  )

  const feeFields = (
    <div className="grid gap-4 sm:grid-cols-3">
      {amountField("total", "Total amount")}
      {amountField("paid", "Paid amount")}
      {amountField("due", "Due amount", "Auto-filled, but you can change it")}
    </div>
  )

  const dateField = (
    <Field id={`${uid}-date`} label="Admission date" error={errors.date}>
      <Popover open={dateOpen} onOpenChange={setDateOpen}>
        <PopoverTrigger asChild>
          <Button
            id={`${uid}-date`}
            type="button"
            variant="outline"
            className={cn("w-full justify-start font-normal", field, !values.date && "text-muted-foreground")}
            aria-invalid={!!errors.date}
          >
            <CalendarIcon className="text-muted-foreground" />
            {values.date ? formatDate(values.date) : "Pick a date"}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="end">
          <Calendar
            mode="single"
            selected={Number.isNaN(selectedDate.getTime()) ? undefined : selectedDate}
            defaultMonth={Number.isNaN(selectedDate.getTime()) ? undefined : selectedDate}
            captionLayout="dropdown"
            onSelect={(d) => {
              if (d) set("date", dateToISO(d))
              setDateOpen(false)
            }}
          />
        </PopoverContent>
      </Popover>
    </Field>
  )

  const remarksField = (
    <Field id={`${uid}-remarks`} label="Remarks" hideLabel={page} error={errors.remarks}>
      <Textarea
        id={`${uid}-remarks`}
        value={values.remarks}
        onChange={(e) => set("remarks", e.target.value.slice(0, REMARKS_MAX))}
        placeholder="e.g. will pay the balance after the exam form, documents pending, referred by…"
        rows={2}
        className="min-h-16 resize-y"
        aria-invalid={!!errors.remarks}
      />
      {values.remarks.length > REMARKS_MAX * 0.8 && (
        <p className="text-right text-xs text-muted-foreground tabular-nums">
          {values.remarks.length}/{REMARKS_MAX}
        </p>
      )}
    </Field>
  )

  const duplicateWarning = duplicate && (
    <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-900 dark:text-amber-200">
      <AlertTriangleIcon className="mt-0.5 size-4 shrink-0" />
      <p>
        <span className="font-medium">{duplicate.name}</span> is already admitted to this course with this phone number
        ({formatDate(duplicate.date)}).
      </p>
    </div>
  )

  if (!page) {
    return (
      <form onSubmit={handleSubmit} noValidate className="grid gap-4">
        {nameField}
        {phoneField}
        {courseField}
        {feeFields}
        {dateField}
        {remarksField}
        {duplicateWarning}
        <DialogFooter className="mt-2">
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit">{student ? "Save changes" : "Add student"}</Button>
        </DialogFooter>
      </form>
    )
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="grid gap-8">
      <FormSection icon={UserIcon} title="Student" description="Who is joining">
        <div className="grid gap-4 sm:grid-cols-2">
          {nameField}
          {phoneField}
        </div>
      </FormSection>

      <FormSection icon={BookOpenIcon} title="Course & fees" description="What they're enrolling in and what's still pending">
        {courseField}
        {feeFields}
        <div className="grid gap-4 sm:grid-cols-2">{dateField}</div>
      </FormSection>

      <FormSection icon={NotebookPenIcon} title="Remarks" description="Notes for staff">
        {remarksField}
      </FormSection>

      {duplicateWarning}

      {/* Stays pinned to the bottom of the window so "Add student" is always in reach */}
      <div className="sticky bottom-0 z-10 -mx-(--card-spacing) -mb-(--card-spacing) flex flex-col-reverse gap-3 rounded-b-xl border-t bg-card/90 px-(--card-spacing) py-4 backdrop-blur-md sm:flex-row sm:items-center sm:justify-between">
        <p className="hidden text-xs text-muted-foreground sm:block">
          Press <Kbd>Enter</Kbd> to save
        </p>
        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          {onCancel && (
            <Button type="button" variant="ghost" size="lg" onClick={onCancel} disabled={pending}>
              <RotateCcwIcon /> Clear
            </Button>
          )}
          <Button type="submit" size="lg" disabled={pending} className="min-w-36">
            {pending ? <Loader2Icon className="animate-spin" /> : <CheckIcon />}
            {pending ? "Saving…" : "Add student"}
          </Button>
        </div>
      </div>
    </form>
  )
}

function FormSection({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>
  title: string
  description: string
  children: React.ReactNode
}) {
  return (
    <section className="grid gap-4">
      <div className="flex items-center gap-3">
        <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
          <Icon className="size-4" />
        </div>
        <div>
          <h3 className="text-sm leading-tight font-semibold">{title}</h3>
          <p className="text-xs text-muted-foreground">{description}</p>
        </div>
      </div>
      {children}
    </section>
  )
}

function Field({
  id,
  label,
  hideLabel = false,
  error,
  hint,
  children,
}: {
  id: string
  label: string
  /** Keep the label for screen readers only (when a section title already says it) */
  hideLabel?: boolean
  error?: string
  hint?: string
  children: React.ReactNode
}) {
  return (
    <div className="grid content-start gap-1.5">
      <Label htmlFor={id} className={cn(hideLabel && "sr-only")}>
        {label}
      </Label>
      {children}
      {error ? (
        <p className="text-xs text-destructive">{error}</p>
      ) : (
        hint && <p className="text-xs text-muted-foreground">{hint}</p>
      )}
    </div>
  )
}
