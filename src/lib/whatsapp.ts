import { siteConfig } from "@/config"
import { formatDate } from "@/lib/format"
import type { LeadDetails } from "@/lib/contact-import"
import { formatINR, type Student } from "@/lib/student"

/** Templates for each WhatsApp page: admitted students have a course and fees, leads from a file don't. */
export const MESSAGE_TEMPLATES = [
  {
    id: "fees",
    for: "students",
    label: "Fee reminder",
    text:
      `Hello {name},\n\nThis is a reminder from *${siteConfig.instituteName}*. ` +
      `{due} is pending for your {course} admission. Please clear it at the earliest.\n\nThank you!`,
  },
  {
    id: "exam",
    for: "students",
    label: "Exam update",
    text:
      `Dear {name},\n\nThe NIOS exam date sheet for {course} has been released. ` +
      `Please visit *${siteConfig.instituteName}* to collect your admit card and exam details.\n\nAll the best!`,
  },
  {
    id: "invite",
    for: "leads",
    label: "Admission invite",
    text:
      `Hello {name},\n\nGreetings from *${siteConfig.instituteName}*. Admissions are open for NIOS Class 10 and Class 12 — ` +
      `you can complete your studies even if you had to leave school earlier.\n\n` +
      `Reply to this message or visit us to know the fees, documents and exam dates.\n\nThank you!`,
  },
] as const satisfies readonly { id: string; for: "students" | "leads"; label: string; text: string }[]

export const templatesFor = (page: "students" | "leads") => MESSAGE_TEMPLATES.filter((t) => t.for === page)

/** Anyone who can get a message: an admitted student, or a lead imported from a file. */
export type Recipient = {
  id: string
  name: string
  phone: string
  course?: string
  due?: number
  date?: string
  /** Columns read from the leads file (school, district, father's name…) */
  details?: LeadDetails
  source: "student" | "file"
  /** A lead whose number already belongs to an admitted student */
  admitted?: boolean
}

export const studentToRecipient = (s: Student): Recipient => ({
  id: s.id,
  name: s.name,
  phone: s.phone,
  course: s.course,
  due: s.due,
  date: s.date,
  source: "student",
})

type MessageRecipient = Pick<Recipient, "name" | "course" | "due" | "date" | "details">

/** Words in {braces} that are swapped for each person's own details. */
export const PLACEHOLDERS: {
  key: string
  label: string
  example: string
  for: "students" | "leads" | "both"
  get: (r: MessageRecipient) => string | undefined
}[] = [
  { key: "name", label: "Name", example: "Rahul Kumar", for: "both", get: (r) => r.name },
  { key: "course", label: "Course", example: "Class 10", for: "students", get: (r) => r.course },
  { key: "due", label: "Due amount", example: "₹2,500", for: "students", get: (r) => (r.due == null ? undefined : formatINR(r.due)) },
  { key: "date", label: "Admission date", example: "05 Jul 2026", for: "students", get: (r) => (r.date ? formatDate(r.date) : undefined) },
  { key: "school", label: "School", example: "Remuna High School", for: "leads", get: (r) => r.details?.school },
  { key: "district", label: "District", example: "Balasore", for: "leads", get: (r) => r.details?.district },
  { key: "father", label: "Father's name", example: "Pradeep Sahoo", for: "leads", get: (r) => r.details?.fatherName },
  { key: "last_class", label: "Last class", example: "9", for: "leads", get: (r) => r.details?.lastClass },
]

const byKey = new Map(PLACEHOLDERS.map((p) => [p.key, p]))

/** Fills {name}, {course}, {school}… with the person's details. Unknown {words} are left as typed. */
export function fillMessage(template: string, r: MessageRecipient) {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => {
    const p = byKey.get(key.toLowerCase())
    if (!p) return match
    return p.get(r)?.trim() || (p.key === "name" ? "Student" : "")
  })
}

/** Placeholders used in the message that some recipients have no value for (they'd come out blank). */
export function blankPlaceholders(template: string, recipients: MessageRecipient[]) {
  const used = new Set([...template.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!.toLowerCase()))
  return PLACEHOLDERS.filter((p) => p.key !== "name" && used.has(p.key))
    .map((p) => ({ key: p.key, count: recipients.filter((r) => !p.get(r)?.trim()).length }))
    .filter((b) => b.count > 0)
}

/** Opens a WhatsApp chat with an Indian 10-digit number and the message already typed. */
export const whatsappUrl = (phone: string, text: string) =>
  `https://wa.me/91${phone}?text=${encodeURIComponent(text)}`

/** One-click fee reminder used in the Students table. */
export const whatsappReminderUrl = (s: MessageRecipient & { phone: string }) =>
  whatsappUrl(s.phone, fillMessage(MESSAGE_TEMPLATES[0].text, s))
