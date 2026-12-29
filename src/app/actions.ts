"use server"

import { refresh } from "next/cache"
import { z } from "zod"

import { requireLogin } from "@/lib/auth/session"
import { getStore } from "@/lib/store"
import { fieldErrors, settledFees, studentInputSchema, type StudentFieldErrors } from "@/lib/student"

export type ActionResult = { ok: true } | { ok: false; error: string; fieldErrors?: StudentFieldErrors }

const idSchema = z.string().min(1).max(100)

// Every action checks the login itself: server actions can be called directly, not only from the dashboard.

export async function createStudent(input: unknown): Promise<ActionResult> {
  await requireLogin()
  const parsed = studentInputSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: "Please fix the highlighted fields", fieldErrors: fieldErrors(parsed.error) }
  return run(() => getStore().create(parsed.data))
}

export async function updateStudent(id: unknown, input: unknown): Promise<ActionResult> {
  await requireLogin()
  const parsedId = idSchema.safeParse(id)
  const parsed = studentInputSchema.safeParse(input)
  if (!parsedId.success) return { ok: false, error: "Invalid student" }
  if (!parsed.success) return { ok: false, error: "Please fix the highlighted fields", fieldErrors: fieldErrors(parsed.error) }
  return run(() => getStore().update(parsedId.data, parsed.data))
}

export async function markStudentPaid(id: unknown): Promise<ActionResult> {
  await requireLogin()
  const parsedId = idSchema.safeParse(id)
  if (!parsedId.success) return { ok: false, error: "Invalid student" }
  return run(() => getStore().update(parsedId.data, settledFees))
}

export async function deleteStudent(id: unknown): Promise<ActionResult> {
  await requireLogin()
  const parsedId = idSchema.safeParse(id)
  if (!parsedId.success) return { ok: false, error: "Invalid student" }
  return run(() => getStore().remove(parsedId.data))
}

export async function deleteStudents(ids: unknown): Promise<ActionResult & { deleted?: number }> {
  await requireLogin()
  const parsed = z.array(idSchema).min(1).max(1000).safeParse(ids)
  if (!parsed.success) return { ok: false, error: "No students selected" }
  let deleted = 0
  const res = await run(async () => {
    deleted = await getStore().removeMany(parsed.data)
  })
  return res.ok ? { ok: true, deleted } : res
}

async function run(fn: () => Promise<unknown>): Promise<ActionResult> {
  try {
    await fn()
    refresh()
    return { ok: true }
  } catch (err) {
    console.error("[students]", err)
    return { ok: false, error: friendlyError(err) }
  }
}

function friendlyError(err: unknown): string {
  const e = err as { code?: number | string; status?: number; message?: string }
  const code = Number(e.status ?? e.code)
  if (code === 403) return "No access to the Google Sheet. Share it with the service account email as Editor."
  if (code === 404) return "Google Sheet not found. Check GOOGLE_SHEET_ID in .env.local."
  if (code === 429) return "Google Sheets is busy (too many requests). Wait a few seconds and try again."
  if (e.message?.includes("not found in the sheet")) return e.message
  return "Something went wrong while saving. Please try again."
}
