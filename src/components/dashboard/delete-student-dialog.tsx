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

export function DeleteStudentDialog({
  student,
  onCancel,
  onConfirm,
}: {
  student: Student | null
  onCancel: () => void
  onConfirm: (s: Student) => void
}) {
  return (
    <AlertDialog open={!!student} onOpenChange={(o) => !o && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogMedia className="bg-destructive/10 text-destructive">
            <Trash2Icon />
          </AlertDialogMedia>
          <AlertDialogTitle>Delete {student?.name}?</AlertDialogTitle>
          <AlertDialogDescription>
            This removes the student&apos;s row from the Google Sheet.
            {student && student.due > 0 && <> They still have {formatINR(student.due)} pending.</>} This can&apos;t be undone from
            the dashboard.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() => student && onConfirm(student)}
          >
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
