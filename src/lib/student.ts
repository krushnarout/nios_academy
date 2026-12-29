import { z } from "zod"

/** One admission record — one row in the Google Sheet. */
export type Student = {
  id: string
  name: string
  phone: string
  course: string
  /** Total course fee; 0 when it was never recorded (students added before this field existed) */
  total: number
  /** Amount paid so far */
  paid: number
  /** Amount still pending. Equals total - paid whenever a total is recorded. */
  due: number
  /** Admission date, YYYY-MM-DD */
  date: string
  /** Free-text notes for staff (optional) */
  remarks: string
  createdAt: string
  updatedAt: string
}

const amount = (label: string) =>
  z.coerce
    .number({ error: `${label} must be a number` })
    .min(0, `${label} can't be negative`)
    .max(10_000_000, "That amount looks too large")

/** Fields the user fills in. Shared by the form (client) and the server actions. */
export const studentInputSchema = z.object({
  name: z
    .string()
    .trim()
    .transform((s) => s.replace(/\s+/g, " "))
    .pipe(z.string().min(2, "Enter the student's name").max(100, "Name is too long")),
  phone: z
    .string()
    .transform((s) => {
      const digits = s.replace(/\D/g, "")
      // Accept +91 / 0 prefixes and keep the 10-digit number
      if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2)
      if (digits.length === 11 && digits.startsWith("0")) return digits.slice(1)
      return digits
    })
    .pipe(z.string().regex(/^\d{10}$/, "Enter a valid 10-digit phone number")),
  course: z.string().trim().min(1, "Enter a course").max(100, "Course name is too long"),
  total: amount("Total").default(0),
  paid: amount("Paid").default(0),
  due: amount("Due"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick the admission date"),
  remarks: z.string().trim().max(500, "Keep remarks under 500 characters").default(""),
}).superRefine(({ total, paid, due }, ctx) => {
  const fail = (path: "total" | "paid" | "due", message: string) => ctx.addIssue({ code: "custom", path: [path], message })
  if (total === 0) {
    if (paid > 0) fail("total", "Enter the total amount")
  } else if (paid > total) fail("paid", "Paid can't be more than the total")
  else if (due > total) fail("due", "Due can't be more than the total")
  else if (Math.abs(total - paid - due) > 0.005) fail("due", "Paid and due must add up to the total")
})

export type StudentInput = z.infer<typeof studentInputSchema>
export type StudentFieldErrors = Partial<Record<keyof StudentInput, string>>

export function fieldErrors(error: z.ZodError): StudentFieldErrors {
  const out: StudentFieldErrors = {}
  for (const issue of error.issues) {
    const key = issue.path[0] as keyof StudentInput
    if (key && !out[key]) out[key] = issue.message
  }
  return out
}

/** Rupees without floating-point noise (0.1 + 0.2) */
export const roundMoney = (n: number) => Math.round(n * 100) / 100

/** The fee fields once a student has cleared everything. */
export const settledFees = (s: Student) => ({ due: 0, paid: s.total > 0 ? s.total : s.paid })

export const formatINR = (n: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n || 0)
