"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { UserPlusIcon } from "lucide-react"

import { DeleteStudentDialog } from "@/components/dashboard/delete-student-dialog"
import { DeleteStudentsDialog } from "@/components/dashboard/delete-students-dialog"
import { OpenSheetButton, PageHeader } from "@/components/dashboard/page-header"
import { StudentFormDialog } from "@/components/dashboard/student-form-dialog"
import { StudentsTable } from "@/components/dashboard/students-table"
import { useStudents } from "@/components/dashboard/use-students"
import { Button } from "@/components/ui/button"
import type { StudentsData } from "@/lib/load-students"
import type { Student } from "@/lib/student"

export function StudentsView({ students, sheetUrl }: StudentsData) {
  const router = useRouter()
  const { list, courses, update, markPaid, remove, removeMany } = useStudents(students)
  const [editing, setEditing] = useState<Student | null>(null)
  const [deleting, setDeleting] = useState<Student | null>(null)
  const [deletingMany, setDeletingMany] = useState<Student[]>([])

  return (
    <div className="space-y-6">
      <PageHeader title="Students" description="Search, edit and follow up on every admitted student.">
        <OpenSheetButton sheetUrl={sheetUrl} />
        <Button size="lg" asChild>
          <Link href="/students/new">
            <UserPlusIcon /> Add student
          </Link>
        </Button>
      </PageHeader>

      <StudentsTable
        students={list}
        courses={courses}
        onAdd={() => router.push("/students/new")}
        onEdit={setEditing}
        onMarkPaid={markPaid}
        onDelete={setDeleting}
        onDeleteMany={setDeletingMany}
      />

      <StudentFormDialog
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        student={editing}
        courses={courses}
        existing={list}
        onSubmit={(input) => {
          if (editing) update(editing.id, input)
          setEditing(null)
        }}
      />

      <DeleteStudentsDialog
        open={deletingMany.length > 0}
        students={deletingMany}
        onCancel={() => setDeletingMany([])}
        onConfirm={() => {
          removeMany(deletingMany)
          setDeletingMany([])
        }}
      />

      <DeleteStudentDialog
        student={deleting}
        onCancel={() => setDeleting(null)}
        onConfirm={(s) => {
          setDeleting(null)
          remove(s)
        }}
      />
    </div>
  )
}
