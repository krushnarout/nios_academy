import { NextResponse, type NextRequest } from "next/server"

import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth/token"

/**
 * First line of defence: logged-out visitors go to /login, logged-in staff skip it.
 * Pages and server actions still check the session themselves (see src/lib/auth/session.ts).
 */
export async function proxy(request: NextRequest) {
  const loggedIn = await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value)
  const onLogin = request.nextUrl.pathname === "/login"

  if (!loggedIn && !onLogin) return NextResponse.redirect(new URL("/login", request.nextUrl))
  if (loggedIn && onLogin) return NextResponse.redirect(new URL("/", request.nextUrl))
  return NextResponse.next()
}

export const config = {
  // Everything except Next.js build files and public images/icons
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|webp|ico)$).*)"],
}
