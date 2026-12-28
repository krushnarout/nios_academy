"use client"

import { Trash2Icon } from "lucide-react"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { formatINR, type Student } from "@/lib/student"

/** Asks before permanently deleting admitted students from the Google Sheet. */
export function DeleteStudentsDialog({
  open,
  students,
  onCancel,
  onConfirm,
}: {
  open: boolean
  students: (Pick<Student, "id" | "name" | "phone"> & { due?: number })[]
  onCancel: () => void
  onConfirm: () => void
}) {
  const n = students.length
  const pending = students.reduce((sum, s) => sum + (s.due ?? 0), 0)
  const withDues = students.filter((s) => (s.due ?? 0) > 0).length
  return (
    <AlertDialog open={open && n > 0} onOpenChange={(o) => !o && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogMedia className="bg-destructive/10 text-destructive">
            <Trash2Icon />
          </AlertDialogMedia>
          <AlertDialogTitle>
            Delete {n === 1 ? students[0]!.name || "this student" : `${n} students`}?
          </AlertDialogTitle>
          <AlertDialogDescription>
            This removes {n === 1 ? "their row" : "their rows"} from the Google Sheet and can&apos;t be undone from the dashboard.
            {withDues > 0 && (
              <>
                {" "}
                {n === 1 ? "They still have" : withDues === 1 ? "1 of them still has" : `${withDues} of them still have`}{" "}
                <span className="font-medium text-destructive">{formatINR(pending)}</span> pending.
              </>
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {n > 1 && (
          <ul className="max-h-40 overflow-y-auto rounded-lg border text-sm">
            {students.map((s) => (
              <li key={s.id} className="flex justify-between gap-3 border-b px-3 py-1.5 last:border-b-0">
                <span className="truncate">{s.name || "No name"}</span>
                <span className="shrink-0 text-muted-foreground tabular-nums">{s.phone.replace(/^(\d{5})(\d{5})$/, "$1 $2")}</span>
              </li>
            ))}
          </ul>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onConfirm}>
            Delete {n === 1 ? "student" : `${n} students`}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
