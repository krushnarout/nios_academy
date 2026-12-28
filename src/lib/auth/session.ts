import "server-only"

import { cookies, headers } from "next/headers"
import { redirect } from "next/navigation"

import { SESSION_COOKIE, SESSION_MAX_AGE_SECONDS, signSessionToken, verifySessionToken } from "./token"

export async function isLoggedIn(): Promise<boolean> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value
  return verifySessionToken(token)
}

/**
 * Call this before reading or changing student data.
 * proxy.ts already redirects logged-out visitors, but that is only a first filter:
 * server actions can be called directly, so each one checks again here.
 */
export async function requireLogin(): Promise<void> {
  if (!(await isLoggedIn())) redirect("/login")
}

export async function createSession(): Promise<void> {
  const expiresAt = Date.now() + SESSION_MAX_AGE_SECONDS * 1000
  const token = await signSessionToken(expiresAt)
  // Secure (https-only) when the site is served over https, e.g. on Vercel. On the office laptop it runs on plain
  // http (localhost or the laptop's network address), where a Secure cookie would be dropped and login would fail.
  const proto = (await headers()).get("x-forwarded-proto") ?? ""
  ;(await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: proto.split(",")[0]!.trim() === "https",
    sameSite: "lax",
    path: "/",
    expires: new Date(expiresAt),
  })
}

export async function deleteSession(): Promise<void> {
  ;(await cookies()).delete(SESSION_COOKIE)
}
