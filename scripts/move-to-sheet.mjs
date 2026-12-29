/**
 * npm run move-to-sheet
 *
 * One-time move: copies the students saved in demo mode (.data/students.json) into the Google Sheet,
 * after the sheet has been connected in .env.local.
 *
 * - Only adds rows; never changes or deletes anything already in the sheet.
 * - Safe to run again: a student already in the sheet (same ID, or same name + phone) is skipped.
 * - .data/students.json is left as it is, as a backup.
 *
 * Writes rows in the same layout as src/lib/store/sheets.ts (keep the two in step).
 */
import { readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

import { sheets as sheetsApi } from "@googleapis/sheets"
import { JWT } from "google-auth-library"
// Installed with Next.js; reads .env.local exactly the way the dashboard does
import nextEnv from "@next/env"

const HEADER = ["ID", "Name", "Phone", "Course", "Due", "Admission Date", "Created At", "Updated At", "Remarks", "Total", "Paid"]
const LAST_COL = String.fromCharCode(64 + HEADER.length) // "K"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const fail = (text) => {
  console.error(`\n*** ${text}\n`)
  process.exit(1)
}

// ── Settings ──────────────────────────────────────────────────────────────────
nextEnv.loadEnvConfig(root, false, { info: () => {}, error: console.error })
const sheetId = process.env.GOOGLE_SHEET_ID?.trim()
const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim()
const rawKey = process.env.GOOGLE_PRIVATE_KEY
const tabName = process.env.GOOGLE_SHEET_TAB?.trim() || "Students"
if (!sheetId || !email || !rawKey) {
  fail("The Google Sheet isn't connected yet. Add GOOGLE_SHEET_ID, GOOGLE_SERVICE_ACCOUNT_EMAIL and GOOGLE_PRIVATE_KEY to .env.local (see SETUP.md section 2), then run this again.")
}

// ── Students saved in demo mode ───────────────────────────────────────────────
const FILE = join(root, ".data", "students.json")
let local
try {
  local = JSON.parse(readFileSync(FILE, "utf8"))
} catch (err) {
  if (err.code === "ENOENT") {
    console.log("No demo-mode students on this computer (.data/students.json not found). Nothing to move.")
    process.exit(0)
  }
  fail(`Could not read ${FILE}: ${err.message}`)
}
if (!Array.isArray(local) || local.length === 0) {
  console.log("No demo-mode students to move.")
  process.exit(0)
}
console.log(`Found ${local.length} students saved in demo mode.`)

// ── Google Sheet ──────────────────────────────────────────────────────────────
const auth = new JWT({
  email,
  // .env files store the key with literal "\n": turn them back into newlines
  key: rawKey.replace(/\\n/g, "\n").replace(/^"|"$/g, ""),
  scopes: ["https://www.googleapis.com/auth/spreadsheets"],
})
const api = sheetsApi({ version: "v4", auth })
const tab = `'${tabName.replace(/'/g, "''")}'`

try {
  // Tab and header row, as the dashboard creates them on first use
  const meta = await api.spreadsheets.get({ spreadsheetId: sheetId, fields: "sheets.properties.title" })
  if (!meta.data.sheets?.some((s) => s.properties?.title === tabName)) {
    await api.spreadsheets.batchUpdate({
      spreadsheetId: sheetId,
      requestBody: { requests: [{ addSheet: { properties: { title: tabName } } }] },
    })
  }
  const head = await api.spreadsheets.values.get({ spreadsheetId: sheetId, range: `${tab}!A1:${LAST_COL}1` })
  const have = head.data.values?.[0]?.length ?? 0
  if (have < HEADER.length) {
    await api.spreadsheets.values.update({
      spreadsheetId: sheetId,
      range: `${tab}!${String.fromCharCode(65 + have)}1:${LAST_COL}1`,
      valueInputOption: "RAW",
      requestBody: { values: [HEADER.slice(have)] },
    })
  }

  // What the sheet already has, to skip students moved before (or typed in by hand)
  const res = await api.spreadsheets.values.get({
    spreadsheetId: sheetId,
    range: `${tab}!A2:${LAST_COL}`,
    valueRenderOption: "UNFORMATTED_VALUE",
  })
  const rows = res.data.values ?? []
  const key = (name, phone) => `${String(name ?? "").trim().toLowerCase()}|${String(phone ?? "").replace(/\D/g, "").slice(-10)}`
  const ids = new Set(rows.map((r) => String(r[0] ?? "").trim()).filter(Boolean))
  const people = new Set(rows.map((r) => key(r[1], r[2])))

  const toMove = []
  const skipped = []
  for (const s of local) {
    if (!s || !s.name) continue
    if (ids.has(s.id) || people.has(key(s.name, s.phone))) skipped.push(s.name)
    else toMove.push(s)
  }

  if (toMove.length) {
    await api.spreadsheets.values.append({
      spreadsheetId: sheetId,
      range: `${tab}!A:${LAST_COL}`,
      valueInputOption: "RAW", // phone numbers stay text
      insertDataOption: "INSERT_ROWS",
      requestBody: {
        values: toMove.map((s) => [
          s.id ?? crypto.randomUUID(),
          s.name,
          s.phone ?? "",
          s.course ?? "",
          Number(s.due) || 0,
          s.date ?? "",
          s.createdAt ?? "",
          s.updatedAt ?? "",
          s.remarks ?? "",
          s.total || "",
          s.total || s.paid ? (s.paid ?? 0) : "",
        ]),
      },
    })
  }

  console.log(`\nMoved to the Google Sheet: ${toMove.length}`)
  for (const s of toMove) console.log(`  + ${s.name} (${s.phone})`)
  if (skipped.length) {
    console.log(`Already in the sheet, skipped: ${skipped.length}`)
    for (const name of skipped) console.log(`  = ${name}`)
  }
  console.log(`\nDone. Open the sheet: https://docs.google.com/spreadsheets/d/${sheetId}/edit`)
  console.log("The original file .data/students.json was kept as a backup.")
  console.log("Now restart the dashboard (Ctrl + C, then npm start) to see them.")
} catch (err) {
  const msg = err?.response?.data?.error?.message ?? err?.message ?? String(err)
  if (/permission|403/i.test(msg)) {
    fail(`Google refused access: ${msg}\nShare the sheet with ${email} as Editor (SETUP.md section 2c), then run this again.`)
  }
  if (/not found|404/i.test(msg)) fail(`Sheet not found: ${msg}\nCheck GOOGLE_SHEET_ID in .env.local.`)
  fail(`Could not move the students: ${msg}\nNo students were added. Fix the problem above and run this again.`)
}
