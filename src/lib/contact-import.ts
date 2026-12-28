/**
 * Reads names and phone numbers out of a PDF, Excel or CSV file — entirely in the browser,
 * so the file is never uploaded anywhere.
 */

/** Columns read from a leads sheet, besides name and phone. Headers are matched loosely (typos and snake_case are fine). */
export const LEAD_FIELDS = [
  { key: "slNo", label: "Sl no" },
  { key: "fatherName", label: "Father's name" },
  { key: "gender", label: "Gender" },
  { key: "age", label: "Age" },
  { key: "district", label: "District" },
  { key: "address", label: "Address" },
  { key: "school", label: "School" },
  { key: "className", label: "Class" },
  { key: "passoutYear", label: "Passout year" },
  { key: "dropoutStatus", label: "Dropout / never enrolled" },
  { key: "dropoutPeriod", label: "Approx. dropout period" },
  { key: "lastClass", label: "Last class attended" },
] as const

export type LeadField = (typeof LEAD_FIELDS)[number]["key"]
export type LeadDetails = Partial<Record<LeadField, string>>

export type ImportedContact = { name: string; phone: string; details: LeadDetails }

export type ImportResult = {
  contacts: ImportedContact[]
  /** Rows that looked like a person but had no valid 10-digit mobile number */
  skipped: number
  /** Numbers that appeared more than once in the file */
  duplicates: number
}

export const IMPORT_ACCEPT = ".pdf,.xlsx,.xls,.csv,application/pdf,text/csv"
const MAX_BYTES = 10 * 1024 * 1024

type Row = string[]

export async function importContacts(file: File): Promise<ImportResult> {
  if (file.size > MAX_BYTES) throw new Error("File is larger than 10 MB.")
  const ext = file.name.split(".").pop()?.toLowerCase()
  const rows =
    ext === "pdf" || file.type === "application/pdf"
      ? await readPdf(file)
      : ext === "xlsx" || ext === "xls" || ext === "csv"
        ? await readSpreadsheet(file)
        : null
  if (!rows) throw new Error("Choose a PDF, Excel (.xlsx, .xls) or CSV file.")
  // Spreadsheet columns always line up with the header; in a PDF an empty cell can shift them
  return rowsToContacts(rows, { exactColumns: ext !== "pdf" })
}

/* ───────────── Readers: every format becomes rows of cells ───────────── */

async function readSpreadsheet(file: File): Promise<Row[]> {
  const XLSX = await import("xlsx")
  const wb = XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: true })
  const rows: Row[] = []
  for (const name of wb.SheetNames) {
    const sheet = wb.Sheets[name]
    if (!sheet) continue
    // raw values, so a number like 919876543210 doesn't come back as "9.19877E+11"
    const data = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: true, defval: "" })
    for (const r of data) rows.push(r.map(cellToString))
  }
  return rows
}

function cellToString(v: unknown): string {
  // Dates only appear here as a month ("approx. dropout month"), so show them as "Mar 2023"
  if (v instanceof Date) return v.toLocaleDateString("en-IN", { month: "short", year: "numeric" })
  if (typeof v === "number") return Number.isInteger(v) ? v.toFixed(0) : String(v)
  return String(v ?? "").trim()
}

async function readPdf(file: File): Promise<Row[]> {
  const { extractTextItems, getDocumentProxy } = await import("unpdf")
  let pdf
  try {
    pdf = await getDocumentProxy(new Uint8Array(await file.arrayBuffer()))
  } catch {
    throw new Error("Couldn't open this PDF. It may be damaged or password protected.")
  }
  const { items } = await extractTextItems(pdf)
  const rows: Row[] = []

  for (const page of items) {
    // Group text pieces that sit on the same line (PDF y grows upwards)
    const pieces = page.filter((it) => it.str.trim()).sort((a, b) => b.y - a.y || a.x - b.x)
    const lines: (typeof pieces)[] = []
    for (const it of pieces) {
      const line = lines[lines.length - 1]
      const tolerance = Math.max(2, (it.fontSize || 10) * 0.5)
      if (line && Math.abs(line[0]!.y - it.y) <= tolerance) line.push(it)
      else lines.push([it])
    }

    // Split each line into cells wherever there is a wide gap (table columns)
    for (const line of lines) {
      line.sort((a, b) => a.x - b.x)
      const cells: string[] = []
      let cell = ""
      let end = -Infinity
      for (const it of line) {
        const gap = it.x - end
        const size = it.fontSize || 10
        // A word space is ~0.25 em; anything wider is a gap between table columns
        if (cell && gap > size * 0.5) {
          cells.push(cell)
          cell = it.str
        } else {
          cell += (cell && gap > size * 0.1 ? " " : "") + it.str
        }
        end = it.x + it.width
      }
      if (cell) cells.push(cell)
      rows.push(cells.map((c) => c.replace(/\s+/g, " ").trim()))
    }
  }

  if (!rows.length) {
    throw new Error("No text found in this PDF — it may be a scanned image. Try an Excel file or a typed PDF instead.")
  }
  return rows
}

/* ───────────── Finding names and numbers ───────────── */

// An Indian mobile number: optional +91 / 91 / 0, then 10 digits starting 6–9 (spaces or dashes allowed),
// and not part of a longer number such as an Aadhaar or enrolment number.
const PHONE_RE = /(?<![\d+])(?:\+?\s?91[\s-]?|0)?([6-9](?:[\s-]?\d){9})(?!\d)/g

export function findPhone(text: string): string | null {
  return findPhoneMatch(text)?.phone ?? null
}

function findPhoneMatch(text: string) {
  for (const m of text.matchAll(PHONE_RE)) {
    // "06782-262626" / "0678 2262626" is a landline (STD code + number), not a mobile
    const groups = m[1]!.split(/[\s-]/).map((g) => g.length)
    if (groups.length === 2 && groups[0]! <= 4) continue
    return { phone: m[1]!.replace(/\D/g, ""), index: m.index }
  }
  return null
}

const NOT_NAMES = new Set([
  "name", "names", "student", "students", "student name", "candidate", "candidate name", "phone", "mobile", "contact",
  "whatsapp", "number", "sl no", "s no", "sr no", "serial", "male", "female", "m", "f", "general", "obc", "sc", "st",
  "ews", "pass", "fail", "paid", "due", "yes", "no", "na", "n a", "nil", "total", "remarks", "course", "class",
])

/** The person's name from a cell, or null if the cell doesn't look like a name. */
function cleanName(cell: string, { strict }: { strict: boolean }): string | null {
  let text = cell.replace(PHONE_RE, " ")
  if (strict && /\d/.test(text.replace(/^\s*\d+\s*[.)-]?\s+/, ""))) return null // e.g. "Class 10", a date, an amount
  text = text
    .replace(/^\s*\d+\s*[.)-]?\s+/, "") // leading serial number "12." / "12)"
    .replace(/\S+@\S+/g, " ") // e-mail addresses
    .replace(/[^\p{L}\s.'-]/gu, " ")
    .replace(/\s+/g, " ")
    .replace(/^[\s.'-]+|[\s.'-]+$/g, "")
  const letters = text.replace(/[^\p{L}]/gu, "")
  if (letters.length < 2 || text.length > 60 || text.split(" ").length > 6) return null
  if (NOT_NAMES.has(text.toLowerCase().replace(/[.'-]/g, " ").replace(/\s+/g, " ").trim())) return null
  // "RAHUL KUMAR" → "Rahul Kumar"
  if (text === text.toUpperCase()) text = text.toLowerCase().replace(/(^|[\s.'-])(\p{L})/gu, (_, p, c: string) => p + c.toUpperCase())
  return text
}

const isNameHeader = (h: string) =>
  /\bname\b|^student$|^candidate$/.test(h) && !/father|mother|guardian|parent|course|school|cent(re|er)|subject|user|file/.test(h)

const phoneHeaderScore = (h: string) => {
  if (!/phone|mobile|\bmob\b|contact|whats\s?app|\bcell\b|\bph\b|number|\bno\b/.test(h)) return 0
  if (/roll|enrol|regist|\breg\b|aadha|admission|serial|\bs\s?no|\bsl\b|\bsr\b|receipt|\bpin\b|\bid\b/.test(h)) return 0
  if (/father|mother|guardian|parent/.test(h)) return 1
  if (/whats/.test(h)) return 4
  if (/phone|mobile|\bmob\b|\bcell\b|\bph\b/.test(h)) return 3
  return 2
}

/** Which lead column a header cell is, e.g. "approx_periood_dropout_month" → dropoutPeriod. */
function leadField(h: string): LeadField | null {
  const dropout = /dr\w{0,3}p\s?out|never|enrol/.test(h) && !/\bno\b|number|\bid\b/.test(h)
  if (/\bsl\b|\bsr\b|\bs no\b|serial|^no$/.test(h)) return "slNo"
  if (/father|guardian|parent/.test(h)) return /phone|mobile|contact|number/.test(h) ? null : "fatherName"
  if (/school|institut|college/.test(h)) return "school"
  if (dropout && /peri\w*d|month|approx|when|date|year/.test(h)) return "dropoutPeriod"
  if (dropout) return "dropoutStatus"
  if (/\blast\b/.test(h) && /class|std|standard/.test(h)) return "lastClass"
  if (/pass\s?out|passing|\byear\b/.test(h)) return "passoutYear"
  if (/\bclass\b|\bstd\b|standard|grade/.test(h)) return "className"
  if (/district|\bdist\b/.test(h)) return "district"
  if (/address|\baddr\b|village|\bvill\b|locality|city|town/.test(h)) return "address"
  if (/gend|\bsex\b/.test(h)) return "gender"
  if (/\bage\b/.test(h)) return "age"
  return null
}

type Header = { row: number; width: number; nameCol: number; phoneCol: number; fields: [LeadField, number][] }

/** Finds a header row like "Sl No | Student Name | Mobile No" in the first rows. */
function findHeader(rows: Row[]): Header | null {
  for (let i = 0; i < Math.min(rows.length, 20); i++) {
    const cells = rows[i]!.map((c) => c.toLowerCase().replace(/[^a-z\s]/g, " ").replace(/\s+/g, " ").trim())
    if (rows[i]!.some((c) => findPhone(c))) continue
    let phoneCol = -1
    let best = 0
    cells.forEach((h, j) => {
      const s = phoneHeaderScore(h)
      if (s > best) [best, phoneCol] = [s, j]
    })
    const nameCol = cells.findIndex((h, j) => j !== phoneCol && isNameHeader(h))
    if (nameCol < 0 && phoneCol < 0) continue

    const fields: [LeadField, number][] = []
    cells.forEach((h, j) => {
      if (j === nameCol || j === phoneCol) return
      const f = leadField(h)
      if (f && !fields.some(([k]) => k === f)) fields.push([f, j])
    })
    return { row: i, width: rows[i]!.length, nameCol, phoneCol, fields }
  }
  return null
}

export function rowsToContacts(rows: Row[], { exactColumns = true }: { exactColumns?: boolean } = {}): ImportResult {
  const header = findHeader(rows)
  const start = header ? header.row + 1 : 0
  const contacts: ImportedContact[] = []
  const seen = new Set<string>()
  let skipped = 0
  let duplicates = 0

  for (const cells of rows.slice(start)) {
    if (!cells.some((c) => c.trim())) continue
    // A repeated header (e.g. on every PDF page)
    if (header && cells.some((c) => /\bname\b/i.test(c)) && !cells.some((c) => findPhone(c))) continue

    // Trust the header's column positions when the row lines up with it
    const cols = header && (exactColumns || cells.length === header.width) ? header : null

    let phone: string | null = null
    let phoneIdx = -1
    if (cols && cols.phoneCol >= 0) {
      phone = findPhone(cells[cols.phoneCol] ?? "")
      if (phone) phoneIdx = cols.phoneCol
    } else {
      for (let j = 0; j < cells.length && !phone; j++) {
        phone = findPhone(cells[j]!)
        if (phone) phoneIdx = j
      }
    }

    let name: string | null = null
    if (cols && cols.nameCol >= 0) name = cleanName(cells[cols.nameCol] ?? "", { strict: false })
    if (!name && !(cols && cols.nameCol >= 0)) {
      for (let j = 0; j < cells.length && !name; j++) if (j !== phoneIdx) name = cleanName(cells[j]!, { strict: true })
      // "Rahul Kumar - 98765 43210 Class 12" in a single cell: the name comes before the number
      if (!name && phoneIdx >= 0) {
        const cell = cells[phoneIdx]!
        const at = findPhoneMatch(cell)?.index ?? 0
        name = cleanName(cell.slice(0, at), { strict: false }) ?? cleanName(cell.slice(at), { strict: false })
      }
    }

    if (!phone) {
      if (name) skipped++
      continue
    }
    if (seen.has(phone)) {
      duplicates++
      continue
    }
    seen.add(phone)

    const details: LeadDetails = {}
    for (const [field, j] of cols?.fields ?? []) {
      const value = (cells[j] ?? "").replace(/\s+/g, " ").trim()
      if (value) details[field] = field === "fatherName" ? (cleanName(value, { strict: false }) ?? value) : value
    }
    contacts.push({ name: name ?? "", phone, details })
  }

  return { contacts, skipped, duplicates }
}
