import { z } from "zod"

/** One admission record — one row in the Google Sheet. */
export type Student = {
  id: string
  name: string
  phone: string
  course: string
  due: number
  /** Admission date, YYYY-MM-DD */
  date: string
  /** Free-text notes for staff (optional) */
  remarks: string
  createdAt: string
  updatedAt: string
}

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
  due: z.coerce
    .number({ error: "Due must be a number" })
    .min(0, "Due can't be negative")
    .max(10_000_000, "That amount looks too large"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick the admission date"),
  remarks: z.string().trim().max(500, "Keep remarks under 500 characters").default(""),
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

export const formatINR = (n: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n || 0)
