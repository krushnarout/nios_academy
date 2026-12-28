import "server-only"

import { connection } from "next/server"

import { requireLogin } from "@/lib/auth/session"
import { getStore } from "@/lib/store"
import type { Student } from "@/lib/student"

export type StudentsData = { students: Student[]; mode: "sheets" | "local"; sheetUrl: string | null }

/**
 * Checks the login, then reads fresh data from Google Sheets (or the demo file) on every request.
 * Returns the error instead of throwing so the page can show a friendly message.
 */
export async function loadStudents(): Promise<{ ok: true; data: StudentsData } | { ok: false; error: unknown }> {
  await connection()
  await requireLogin()
  const store = getStore()
  try {
    const students = await store.list()
    return { ok: true, data: { students, mode: store.mode, sheetUrl: store.sheetUrl } }
  } catch (error) {
    console.error("[students] failed to load", error)
    return { ok: false, error }
  }
}
