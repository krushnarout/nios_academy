import { format, parse, subMonths } from "date-fns"

import type { Student } from "@/lib/student"

/** Today's date as YYYY-MM-DD in the viewer's local time. */
export const todayISO = () => format(new Date(), "yyyy-MM-dd")

export const isoToDate = (iso: string) => parse(iso, "yyyy-MM-dd", new Date())
export const dateToISO = (d: Date) => format(d, "yyyy-MM-dd")

export function formatDate(iso: string) {
  const d = isoToDate(iso)
  return Number.isNaN(d.getTime()) ? iso : format(d, "dd MMM yyyy")
}

/** The last `count` months, oldest first, as { key: "2026-11", label: "Nov" }. */
export function lastMonths(count: number) {
  const now = new Date()
  return Array.from({ length: count }, (_, i) => {
    const d = subMonths(now, count - 1 - i)
    return { key: format(d, "yyyy-MM"), label: format(d, "MMM"), full: format(d, "MMMM yyyy") }
  })
}

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("")

export function downloadCSV(students: Student[], filename: string) {
  const cell = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`
  const rows = [
    ["Name", "Phone", "Course", "Total (INR)", "Paid (INR)", "Due (INR)", "Admission Date", "Remarks"],
    ...students.map((s) => [s.name, s.phone, s.course, s.total || "", s.total || s.paid ? s.paid : "", s.due, s.date, s.remarks]),
  ]
  // BOM so Excel opens Unicode text correctly
  const blob = new Blob(["﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n")], { type: "text/csv" })
  const a = document.createElement("a")
  a.href = URL.createObjectURL(blob)
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
