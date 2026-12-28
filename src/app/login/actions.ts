"use server"

import { createHash, timingSafeEqual } from "node:crypto"
import { headers } from "next/headers"
import { redirect } from "next/navigation"

import { createSession, deleteSession } from "@/lib/auth/session"
import { readAuthEnv } from "@/lib/auth/token"

export type LoginState = { error: string } | undefined

// Simple brute-force guard: 5 wrong passwords per IP locks login for 15 minutes.
// Kept in memory, so it resets when the server restarts (and is per-instance on serverless hosts).
const MAX_ATTEMPTS = 5
const LOCK_MS = 15 * 60 * 1000
const attempts = new Map<string, { count: number; firstAt: number }>()

function sha256(s: string) {
  return createHash("sha256").update(s).digest()
}

async function clientIp() {
  const h = await headers()
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local"
}

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const env = readAuthEnv()
  if (!env) {
    return { error: "Login isn't set up yet. Add ADMIN_PASSWORD and SESSION_SECRET to .env.local (see SETUP.md)." }
  }

  const ip = await clientIp()
  const now = Date.now()
  const entry = attempts.get(ip)
  if (entry && now - entry.firstAt > LOCK_MS) attempts.delete(ip)
  const current = attempts.get(ip)
  if (current && current.count >= MAX_ATTEMPTS) {
    const minutes = Math.ceil((current.firstAt + LOCK_MS - now) / 60000)
    return { error: `Too many wrong attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.` }
  }

  const password = formData.get("password")
  const ok = typeof password === "string" && password.length > 0 && timingSafeEqual(sha256(password), sha256(env.password))

  if (!ok) {
    attempts.set(ip, { count: (current?.count ?? 0) + 1, firstAt: current?.firstAt ?? now })
    await new Promise((r) => setTimeout(r, 400)) // slow down guessing
    return { error: "Wrong password. Please try again." }
  }

  attempts.delete(ip)
  await createSession()
  redirect("/")
}

export async function logout(): Promise<void> {
  await deleteSession()
  redirect("/login")
}
