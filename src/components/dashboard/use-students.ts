"use client"

import { useOptimistic, useTransition } from "react"
import { toast } from "sonner"

import { deleteStudent, deleteStudents, markStudentPaid, updateStudent, type ActionResult } from "@/app/actions"
import { formatINR, settledFees, type Student, type StudentInput } from "@/lib/student"

export type DashboardStudent = Student & { pending?: boolean }

type OptimisticAction =
  | { type: "update"; id: string; patch: Partial<Student> }
  | { type: "remove"; id: string }
  | { type: "removeMany"; ids: string[] }

function reducer(state: DashboardStudent[], action: OptimisticAction): DashboardStudent[] {
  switch (action.type) {
    case "update":
      return state.map((s) => (s.id === action.id ? { ...s, ...action.patch, pending: true } : s))
    case "remove":
      return state.filter((s) => s.id !== action.id)
    case "removeMany": {
      const drop = new Set(action.ids)
      return state.filter((s) => !drop.has(s.id))
    }
  }
}

/** Student list with optimistic updates; each change runs a server action and shows a toast. */
export function useStudents(students: Student[]) {
  const [list, applyOptimistic] = useOptimistic<DashboardStudent[], OptimisticAction>(students, reducer)
  const [, startTransition] = useTransition()

  function mutate(optimistic: OptimisticAction, action: () => Promise<ActionResult>, success: string) {
    startTransition(async () => {
      applyOptimistic(optimistic)
      const res = await action()
      // res is undefined when the session expired and the action redirected to /login
      if (!res) return
      if (res.ok) toast.success(success)
      else toast.error(res.error)
    })
  }

  const courses = [...new Set(list.map((s) => s.course).filter(Boolean))].sort((a, b) => a.localeCompare(b))

  return {
    list,
    courses,
    update: (id: string, input: StudentInput) =>
      mutate({ type: "update", id, patch: input }, () => updateStudent(id, input), `Updated ${input.name}`),
    markPaid: (s: Student) =>
      mutate(
        { type: "update", id: s.id, patch: settledFees(s) },
        () => markStudentPaid(s.id),
        `${formatINR(s.due)} from ${s.name} marked as paid`
      ),
    remove: (s: Student) => mutate({ type: "remove", id: s.id }, () => deleteStudent(s.id), `Deleted ${s.name}`),
    removeMany: (list: Student[]) => {
      const ids = list.map((s) => s.id)
      mutate(
        { type: "removeMany", ids },
        () => deleteStudents(ids),
        list.length === 1 ? `Deleted ${list[0]!.name}` : `Deleted ${list.length} students`
      )
    },
  }
}
