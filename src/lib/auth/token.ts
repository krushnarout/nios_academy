/**
 * Signed session token: "v1.<expiresAtMs>.<signature>".
 *
 * Uses Web Crypto only (no Node APIs, no "server-only") so both proxy.ts and the app can import it.
 * The signing key mixes SESSION_SECRET with ADMIN_PASSWORD, so changing the password logs everyone out.
 */

export const SESSION_COOKIE = "nios_session"
export const SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60 // 7 days

const VERSION = "v1"
const encoder = new TextEncoder()

type AuthEnv = { password: string; secret: string }

/** Returns null when login isn't set up (missing or too-short env vars). */
export function readAuthEnv(): AuthEnv | null {
  const password = process.env.ADMIN_PASSWORD ?? ""
  const secret = process.env.SESSION_SECRET ?? ""
  if (password.length < 1 || secret.length < 32) return null
  return { password, secret }
}

async function hmacKey(env: AuthEnv) {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(`${env.secret}\u0000${env.password}`),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  )
}

function toBase64Url(bytes: ArrayBuffer): string {
  let bin = ""
  for (const b of new Uint8Array(bytes)) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
}

function fromBase64Url(s: string): Uint8Array<ArrayBuffer> | null {
  try {
    const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"))
    const out = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
    return out
  } catch {
    return null
  }
}

export async function signSessionToken(expiresAt: number): Promise<string> {
  const env = readAuthEnv()
  if (!env) throw new Error("Login is not configured")
  const payload = `${VERSION}.${expiresAt}`
  const sig = await crypto.subtle.sign("HMAC", await hmacKey(env), encoder.encode(payload))
  return `${payload}.${toBase64Url(sig)}`
}

/** True only for an untampered, unexpired token. Never throws. */
export async function verifySessionToken(token: string | undefined): Promise<boolean> {
  const env = readAuthEnv()
  if (!env || !token) return false

  const [version, exp, sig, ...rest] = token.split(".")
  if (version !== VERSION || !exp || !sig || rest.length) return false

  const expiresAt = Number(exp)
  if (!Number.isSafeInteger(expiresAt) || expiresAt <= Date.now()) return false

  const sigBytes = fromBase64Url(sig)
  if (!sigBytes) return false

  try {
    // subtle.verify compares in constant time
    return await crypto.subtle.verify("HMAC", await hmacKey(env), sigBytes, encoder.encode(`${version}.${exp}`))
  } catch {
    return false
  }
}
