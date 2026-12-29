import "server-only"

import { sheets as sheetsApi, type sheets_v4 } from "@googleapis/sheets"
import { JWT } from "google-auth-library"

import { roundMoney, type Student, type StudentInput } from "@/lib/student"
import type { StudentStore } from "./types"

/**
 * Google Sheets storage.
 *
 * Layout of the "Students" tab (row 1 is the header, created automatically):
 *   A: ID | B: Name | C: Phone | D: Course | E: Due | F: Admission Date | G: Created At | H: Updated At | I: Remarks |
 *   J: Total | K: Paid
 * (Remarks, Total and Paid were added later as the last columns, so sheets made before it keep working.)
 */
const HEADER = ["ID", "Name", "Phone", "Course", "Due", "Admission Date", "Created At", "Updated At", "Remarks", "Total", "Paid"]
const LAST_COL = String.fromCharCode(64 + HEADER.length) // "K"

type SheetsEnv = { sheetId: string; email: string; key: string; tab: string }

export function readSheetsEnv(): SheetsEnv | null {
  const sheetId = process.env.GOOGLE_SHEET_ID?.trim()
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim()
  const rawKey = process.env.GOOGLE_PRIVATE_KEY
  if (!sheetId || !email || !rawKey) return null
  return {
    sheetId,
    email,
    // .env files usually store the key with literal "\n" — turn them back into newlines
    key: rawKey.replace(/\\n/g, "\n").replace(/^"|"$/g, ""),
    tab: process.env.GOOGLE_SHEET_TAB?.trim() || "Students",
  }
}

export function createSheetsStore(env: SheetsEnv): StudentStore {
  const auth = new JWT({
    email: env.email,
    key: env.key,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  })
  const api = sheetsApi({ version: "v4", auth })
  const values = api.spreadsheets.values
  const tab = `'${env.tab.replace(/'/g, "''")}'`

  let setupDone: Promise<number> | null = null

  /** Makes sure the tab and header row exist. Returns the tab's numeric sheetId (needed for deleting rows). */
  function ensureSetup(): Promise<number> {
    setupDone ??= (async () => {
      const meta = await api.spreadsheets.get({
        spreadsheetId: env.sheetId,
        fields: "sheets.properties(sheetId,title)",
      })
      let sheet = meta.data.sheets?.find((s) => s.properties?.title === env.tab)

      if (!sheet) {
        const res = await api.spreadsheets.batchUpdate({
          spreadsheetId: env.sheetId,
          requestBody: { requests: [{ addSheet: { properties: { title: env.tab } } }] },
        })
        sheet = { properties: res.data.replies?.[0]?.addSheet?.properties }
      }

      const head = await values.get({ spreadsheetId: env.sheetId, range: `${tab}!A1:${LAST_COL}1` })
      const have = head.data.values?.[0]?.length ?? 0
      if (have < HEADER.length) {
        // New sheet: write the whole header. Older sheet: only add the missing titles (e.g. "Remarks"), keep the rest as typed.
        const from = String.fromCharCode(65 + have)
        await values.update({
          spreadsheetId: env.sheetId,
          range: `${tab}!${from}1:${LAST_COL}1`,
          valueInputOption: "RAW",
          requestBody: { values: [HEADER.slice(have)] },
        })
      }
      return sheet?.properties?.sheetId ?? 0
    })().catch((err) => {
      setupDone = null // retry next time
      throw err
    })
    return setupDone
  }

  async function readRows(): Promise<unknown[][]> {
    const res = await values.get({
      spreadsheetId: env.sheetId,
      range: `${tab}!A2:${LAST_COL}`,
      valueRenderOption: "UNFORMATTED_VALUE",
      dateTimeRenderOption: "FORMATTED_STRING",
    })
    return (res.data.values ?? []) as unknown[][]
  }

  /** Finds the 1-based sheet row number for a student id. */
  async function findRow(id: string): Promise<{ row: number; data: unknown[] }> {
    const rows = await readRows()
    const idx = rows.findIndex((r) => String(r[0] ?? "") === id)
    if (idx === -1) throw new Error("This student was not found in the sheet. It may have been deleted.")
    return { row: idx + 2, data: rows[idx] }
  }

  const toRow = (s: Student) => [
    s.id,
    s.name,
    s.phone,
    s.course,
    s.due,
    s.date,
    s.createdAt,
    s.updatedAt,
    s.remarks ?? "",
    // Left blank, not 0, when the total was never recorded
    s.total > 0 ? s.total : "",
    s.total > 0 || s.paid > 0 ? s.paid : "",
  ]

  return {
    mode: "sheets",
    sheetUrl: `https://docs.google.com/spreadsheets/d/${env.sheetId}/edit`,

    async list() {
      await ensureSetup()
      const rows = await readRows()

      // Rows typed directly into the sheet may not have an ID yet — give them one so they can be edited here.
      const missing: sheets_v4.Schema$ValueRange[] = []
      const students: Student[] = []
      rows.forEach((r, i) => {
        if (!r.some((c) => String(c ?? "").trim())) return // blank row
        let id = String(r[0] ?? "").trim()
        if (!id) {
          id = crypto.randomUUID()
          missing.push({ range: `${tab}!A${i + 2}`, values: [[id]] })
        }
        students.push(rowToStudent(id, r))
      })

      if (missing.length) {
        await values.batchUpdate({
          spreadsheetId: env.sheetId,
          requestBody: { valueInputOption: "RAW", data: missing },
        })
      }
      return students
    },

    async create(input: StudentInput) {
      await ensureSetup()
      const now = new Date().toISOString()
      const student: Student = { id: crypto.randomUUID(), ...input, createdAt: now, updatedAt: now }
      await values.append({
        spreadsheetId: env.sheetId,
        range: `${tab}!A:${LAST_COL}`,
        valueInputOption: "RAW", // keep phone numbers as text (no lost leading digits / formatting)
        insertDataOption: "INSERT_ROWS",
        requestBody: { values: [toRow(student)] },
      })
      return student
    },

    async update(id, patch) {
      await ensureSetup()
      const { row, data } = await findRow(id)
      const current = rowToStudent(id, data)
      const next: Student = { ...current, ...(typeof patch === "function" ? patch(current) : patch), id, updatedAt: new Date().toISOString() }
      await values.update({
        spreadsheetId: env.sheetId,
        range: `${tab}!A${row}:${LAST_COL}${row}`,
        valueInputOption: "RAW",
        requestBody: { values: [toRow(next)] },
      })
      return next
    },

    async remove(id) {
      const sheetId = await ensureSetup()
      const { row } = await findRow(id)
      await api.spreadsheets.batchUpdate({
        spreadsheetId: env.sheetId,
        requestBody: {
          requests: [
            { deleteDimension: { range: { sheetId, dimension: "ROWS", startIndex: row - 1, endIndex: row } } },
          ],
        },
      })
    },

    async removeMany(ids) {
      const sheetId = await ensureSetup()
      const drop = new Set(ids)
      const rows = await readRows()
      // Sheet row numbers (data starts on row 2), bottom first so earlier deletions don't shift later ones
      const targets = rows
        .map((r, i) => (drop.has(String(r[0] ?? "")) ? i + 2 : -1))
        .filter((row) => row > 0)
        .sort((a, b) => b - a)
      if (!targets.length) return 0
      await api.spreadsheets.batchUpdate({
        spreadsheetId: env.sheetId,
        requestBody: {
          requests: targets.map((row) => ({
            deleteDimension: { range: { sheetId, dimension: "ROWS", startIndex: row - 1, endIndex: row } },
          })),
        },
      })
      return targets.length
    },
  }
}

function rowToStudent(id: string, r: unknown[]): Student {
  const str = (v: unknown) => String(v ?? "").trim()
  const num = (v: unknown) => {
    const n = Number(String(v ?? "0").replace(/[^\d.-]/g, ""))
    return Number.isFinite(n) ? n : 0
  }
  const total = num(r[9])
  const paid = num(r[10])
  // Rows typed into the sheet with a total but no due: work it out instead of showing "Paid"
  const due = str(r[4]) === "" && total > 0 ? Math.max(0, roundMoney(total - paid)) : num(r[4])
  return {
    id,
    name: str(r[1]),
    phone: str(r[2]),
    course: str(r[3]),
    total,
    paid,
    due,
    date: normalizeDate(str(r[5])),
    createdAt: str(r[6]),
    updatedAt: str(r[7]),
    remarks: str(r[8]),
  }
}

/** Accepts YYYY-MM-DD (what the app writes) or DD/MM/YYYY / DD-MM-YYYY (what people type in Sheets). */
function normalizeDate(v: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v
  const m = v.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/)
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`
  return v
}
