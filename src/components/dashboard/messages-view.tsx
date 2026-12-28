"use client"

import { useMemo, useRef, useState } from "react"
import {
  BracesIcon,
  CheckCheckIcon,
  CheckIcon,
  ChevronLeftIcon,
  DownloadIcon,
  ChevronRightIcon,
  EyeIcon,
  FileSpreadsheetIcon,
  FileUpIcon,
  InfoIcon,
  Loader2Icon,
  MessageCircleIcon,
  RotateCcwIcon,
  SearchIcon,
  SendIcon,
  Trash2Icon,
  UserRoundSearchIcon,
  XIcon,
} from "lucide-react"
import { toast } from "sonner"

import { deleteStudents } from "@/app/actions"

import { DeleteStudentsDialog } from "@/components/dashboard/delete-students-dialog"
import { useMessagesState } from "@/components/dashboard/messages-state"
import { PageHeader } from "@/components/dashboard/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { IMPORT_ACCEPT, importContacts, LEAD_FIELDS, type ImportedContact, type LeadDetails } from "@/lib/contact-import"
import type { StudentsData } from "@/lib/load-students"
import { initials, todayISO } from "@/lib/format"
import { formatINR } from "@/lib/student"
import { cn } from "@/lib/utils"
import {
  fillMessage,
  templatesFor,
  PLACEHOLDERS,
  blankPlaceholders,
  studentToRecipient,
  whatsappUrl,
  type Recipient,
} from "@/lib/whatsapp"

type Status = "all" | "due" | "paid"
/** Which sidebar page this is: WhatsApp → Admitted students, or WhatsApp → Leads from file */
export type MessagesMode = "students" | "leads"
const ALL = "__all"
const MAX_LENGTH = 1500

/** Shown in the preview when nobody is selected yet. */
const SAMPLE: Recipient = {
  id: "sample",
  name: "Rahul Kumar",
  phone: "9876543210",
  course: "Class 10",
  due: 2500,
  date: "2026-07-05",
  source: "student",
}

const byName = (a: Recipient, b: Recipient) => (a.name || "~").localeCompare(b.name || "~")
const formatPhone = (phone: string) => phone.replace(/^(\d{5})(\d{5})$/, "$1 $2")

const PAGES = {
  students: {
    title: "WhatsApp · Admitted students",
    description: "Tick admitted students, write one message and send it to each of them on WhatsApp.",
  },
  leads: {
    title: "WhatsApp · Leads from file",
    description: "Import a PDF or Excel list of leads (cold contacts), pick who to message and send it on WhatsApp.",
  },
} as const

export function MessagesView({ students, page: mode }: Pick<StudentsData, "students"> & { page: MessagesMode }) {
  // Shared between both WhatsApp pages (see messages-state.tsx)
  const { imported, setImported, selected, setSelected, messages, setMessage: setMessageFor, sent, setSent } =
    useMessagesState()
  const message = messages[mode]
  const setMessage = (text: string) => setMessageFor(mode, text)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [sendOpen, setSendOpen] = useState(false)

  // Students being deleted are hidden straight away; the page reloads the list once the sheet is updated
  const [deletedIds, setDeletedIds] = useState<Set<string>>(new Set())
  const studentRecipients = useMemo(
    () => students.filter((s) => !deletedIds.has(s.id)).map(studentToRecipient),
    [students, deletedIds]
  )

  /** Permanently deletes admitted students from the Google Sheet (after the user confirms). */
  const deleteAdmitted = async (ids: string[]) => {
    const drop = new Set(ids)
    setDeletedIds((prev) => new Set([...prev, ...ids]))
    setSelected((prev) => new Set([...prev].filter((id) => !drop.has(id))))
    const res = await deleteStudents(ids)
    if (!res) return // session expired → redirected to /login
    if (res.ok) {
      const n = res.deleted ?? ids.length
      toast.success(`Deleted ${n} ${n === 1 ? "student" : "students"}`, { description: "Removed from the Google Sheet." })
    } else {
      setDeletedIds((prev) => new Set([...prev].filter((id) => !drop.has(id))))
      toast.error(res.error)
    }
  }

  // Everyone ticked on this page, one message per phone number
  const list = mode === "students" ? studentRecipients : imported
  const recipients = useMemo(() => {
    const byPhone = new Map<string, Recipient>()
    for (const r of list) if (selected.has(r.id) && !byPhone.has(r.phone)) byPhone.set(r.phone, r)
    return [...byPhone.values()].sort(byName)
  }, [list, selected])

  /**
   * Adds leads from a file. They stay separate from admitted students and are never saved to the Students list;
   * a lead whose number is already an admitted student is flagged and left unticked.
   */
  const addImported = (contacts: ImportedContact[]) => {
    const admittedPhones = new Set(studentRecipients.map((r) => r.phone))
    const existing = new Set(imported.map((r) => r.id))
    const added: Recipient[] = []
    for (const c of contacts) {
      const id = `file-${c.phone}`
      if (existing.has(id)) continue
      existing.add(id)
      added.push({ id, name: c.name, phone: c.phone, details: c.details, source: "file", admitted: admittedPhones.has(c.phone) })
    }
    setImported((prev) => [...prev, ...added])
    setSelected((prev) => new Set([...prev, ...added.filter((r) => !r.admitted).map((r) => r.id)]))
    return { added: added.length, admitted: added.filter((r) => r.admitted).length }
  }

  /** Deletes leads from the list (they only live on this page), with Undo. */
  const deleteImported = (ids: Set<string>) => {
    const before = imported
    const count = before.filter((r) => ids.has(r.id)).length
    if (!count) return
    setImported((prev) => prev.filter((r) => !ids.has(r.id)))
    setSelected((prev) => new Set([...prev].filter((id) => !ids.has(id))))
    toast.success(`Deleted ${count} ${count === 1 ? "lead" : "leads"}`, {
      duration: 10_000,
      action: {
        label: "Undo",
        onClick: () => {
          // Put them back in their original place, keeping anything imported since
          setImported((cur) => {
            const curIds = new Set(cur.map((r) => r.id))
            const beforeIds = new Set(before.map((r) => r.id))
            return [...before.filter((r) => ids.has(r.id) || curIds.has(r.id)), ...cur.filter((r) => !beforeIds.has(r.id))]
          })
          setSelected((prev) => new Set([...prev, ...ids]))
        },
      },
    })
  }

  const canSend = recipients.length > 0 && message.trim().length > 0

  return (
    <div className="space-y-6">
      <PageHeader title={PAGES[mode].title} description={PAGES[mode].description}>
        <Button variant="outline" size="lg" onClick={() => setPreviewOpen(true)} disabled={!message.trim()}>
          <EyeIcon /> Preview
        </Button>
        <Button
          size="lg"
          className="bg-[#25D366] text-white hover:bg-[#1ebe5b]"
          disabled={!canSend}
          onClick={() => setSendOpen(true)}
        >
          <SendIcon />
          {recipients.length ? `Send to ${recipients.length} ${recipients.length === 1 ? "person" : "people"}` : "Send"}
        </Button>
      </PageHeader>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_26rem]">
        <RecipientsCard
          mode={mode}
          students={studentRecipients}
          onDeleteStudents={deleteAdmitted}
          imported={imported}
          onImport={addImported}
          onDeleteImported={deleteImported}
          selected={selected}
          onChange={setSelected}
          sent={sent}
        />
        <div className="xl:sticky xl:top-6">
          <ComposeCard
            mode={mode}
            message={message}
            onChange={setMessage}
            recipients={recipients}
            onPreview={() => setPreviewOpen(true)}
            onSend={() => setSendOpen(true)}
            canSend={canSend}
          />
        </div>
      </div>

      <PreviewDialog
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        message={message}
        recipients={recipients}
        onSend={() => {
          setPreviewOpen(false)
          setSendOpen(true)
        }}
      />

      <SendDialog
        open={sendOpen}
        onOpenChange={setSendOpen}
        message={message}
        recipients={recipients}
        sent={sent}
        onSent={(id) => setSent((prev) => new Set(prev).add(id))}
        onReset={() => setSent(new Set())}
        onFinish={() => {
          setSendOpen(false)
          const done = new Set(recipients.map((r) => r.id))
          setSelected((prev) => new Set([...prev].filter((id) => !done.has(id))))
          setSent(new Set())
          toast.success("All done", { description: "Selection cleared for the next message." })
        }}
      />
    </div>
  )
}

/* ───────────────────────── Step 1: choose who gets it ───────────────────────── */

function RecipientsCard({
  mode,
  students,
  onDeleteStudents,
  imported,
  onImport,
  onDeleteImported,
  selected,
  onChange,
  sent,
}: {
  mode: MessagesMode
  students: Recipient[]
  onDeleteStudents: (ids: string[]) => Promise<void>
  imported: Recipient[]
  onImport: (contacts: ImportedContact[]) => { added: number; admitted: number }
  onDeleteImported: (ids: Set<string>) => void
  selected: Set<string>
  onChange: (next: Set<string>) => void
  sent: Set<string>
}) {
  const [importing, setImporting] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const handleFile = async (file: File | undefined) => {
    if (!file || importing) return
    setImporting(true)
    try {
      const res = await importContacts(file)
      if (!res.contacts.length) {
        toast.error(`No phone numbers found in ${file.name}`, {
          description: "Make sure the file has a column with 10-digit mobile numbers.",
        })
        return
      }
      const { added, admitted } = onImport(res.contacts)
      const notes = [
        admitted && `${admitted} already admitted (left unticked)`,
        res.duplicates && `${res.duplicates} repeated`,
        res.skipped && `${res.skipped} without a valid number skipped`,
        added < res.contacts.length && `${res.contacts.length - added} imported earlier`,
      ].filter(Boolean)
      toast.success(`${added} ${added === 1 ? "lead" : "leads"} added from ${file.name}`, {
        description: notes.length ? notes.join(" · ") : "All ticked — untick anyone you don't want to message.",
      })
    } catch (err) {
      console.error("[import]", err)
      toast.error(`Couldn't read ${file.name}`, {
        description: err instanceof Error ? err.message : "Please try another file.",
      })
    } finally {
      setImporting(false)
      if (fileRef.current) fileRef.current.value = ""
    }
  }

  const openPicker = () => fileRef.current?.click()

  return (
    <Card className="gap-0 py-0">
      <CardHeader className="border-b py-4">
        <StepTitle n={1} title="Choose who gets it" />
        <CardDescription>
          {mode === "students"
            ? `Tick the admitted students who should get this message (${students.length} in total).`
            : "Leads stay separate from admitted students and are never added to the Students list."}
        </CardDescription>
        <CardAction className="flex items-center gap-2">
          <Badge variant="secondary" className="hidden tabular-nums sm:inline-flex">
            {(mode === "students" ? students : imported).filter((r) => selected.has(r.id)).length} selected
          </Badge>
          {mode === "leads" && (
            <Button variant="outline" size="sm" onClick={openPicker} disabled={importing}>
              {importing ? <Loader2Icon className="animate-spin" /> : <FileUpIcon />} Import file
            </Button>
          )}
        </CardAction>
        <input
          ref={fileRef}
          type="file"
          accept={IMPORT_ACCEPT}
          className="hidden"
          onChange={(e) => handleFile(e.target.files?.[0])}
        />
      </CardHeader>

      {mode === "students" ? (
        <StudentPicker students={students} selected={selected} onChange={onChange} sent={sent} onDelete={onDeleteStudents} />
      ) : imported.length === 0 ? (
        <DropZone importing={importing} onPick={openPicker} onFile={handleFile} />
      ) : (
        <FilePicker
          contacts={imported}
          selected={selected}
          onChange={onChange}
          sent={sent}
          onAddMore={openPicker}
          onDelete={onDeleteImported}
          importing={importing}
        />
      )}
    </Card>
  )
}

function StudentPicker({
  students,
  selected,
  onChange,
  sent,
  onDelete,
}: {
  students: Recipient[]
  selected: Set<string>
  onChange: (next: Set<string>) => void
  sent: Set<string>
  onDelete: (ids: string[]) => Promise<void>
}) {
  const [confirming, setConfirming] = useState(false)
  const [query, setQuery] = useState("")
  const [status, setStatus] = useState<Status>("all")
  const [course, setCourse] = useState(ALL)

  const courses = useMemo(
    () => [...new Set(students.map((s) => s.course ?? "").filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [students]
  )
  const counts = useMemo(
    () => ({
      all: students.length,
      due: students.filter((s) => (s.due ?? 0) > 0).length,
      paid: students.filter((s) => (s.due ?? 0) <= 0).length,
    }),
    [students]
  )

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return students
      .filter((s) => {
        const due = s.due ?? 0
        if (q && !s.name.toLowerCase().includes(q) && !s.phone.includes(q) && !s.course?.toLowerCase().includes(q)) return false
        if (course !== ALL && s.course !== course) return false
        if (status === "due" && !(due > 0)) return false
        if (status === "paid" && due > 0) return false
        return true
      })
      .sort(byName)
  }, [students, query, course, status])
  // Only ticked students you can see are deleted, never ones hidden by a search or filter
  const selectedShown = shown.filter((s) => selected.has(s.id))

  return (
    <>
      <div className="flex flex-col gap-2 border-b p-4 sm:flex-row sm:flex-wrap sm:items-center">
        <Tabs value={status} onValueChange={(v) => setStatus(v as Status)}>
          <TabsList>
            <TabsTrigger value="all">All · {counts.all}</TabsTrigger>
            <TabsTrigger value="due">Fees due · {counts.due}</TabsTrigger>
            <TabsTrigger value="paid">Paid · {counts.paid}</TabsTrigger>
          </TabsList>
        </Tabs>
        <SearchBox value={query} onChange={setQuery} placeholder="Search name, phone, course…" />
        <Select value={course} onValueChange={setCourse}>
          <SelectTrigger className="h-8 sm:w-44" aria-label="Filter by course">
            <SelectValue placeholder="All courses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All courses</SelectItem>
            {courses.map((c) => (
              <SelectItem key={c} value={c}>
                {c}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {students.length > 0 && (
        <div className="flex items-center gap-2 border-b px-4 py-2">
          <p className="text-xs text-muted-foreground">Saved in the Google Sheet</p>
          <Button
            variant="destructive"
            size="sm"
            className="ml-auto"
            disabled={!selectedShown.length}
            onClick={() => setConfirming(true)}
            title="Tick students, then delete them from the Google Sheet"
          >
            <Trash2Icon /> Delete selected{selectedShown.length ? ` (${selectedShown.length})` : ""}
          </Button>
        </div>
      )}

      <DeleteStudentsDialog
        open={confirming}
        students={selectedShown}
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false)
          void onDelete(selectedShown.map((s) => s.id))
        }}
      />

      <PickList
        items={shown}
        all={students}
        selected={selected}
        onChange={onChange}
        sent={sent}
        empty={
          <EmptyList
            title={students.length ? "No students match" : "No students yet"}
            text={students.length ? "Try a different search or filter." : "Add students on the Add student page first."}
          />
        }
      />
    </>
  )
}

function FilePicker({
  contacts,
  selected,
  onChange,
  sent,
  onAddMore,
  onDelete,
  importing,
}: {
  contacts: Recipient[]
  selected: Set<string>
  onChange: (next: Set<string>) => void
  sent: Set<string>
  onAddMore: () => void
  onDelete: (ids: Set<string>) => void
  importing: boolean
}) {
  const [query, setQuery] = useState("")
  const [district, setDistrict] = useState(ALL)
  const [status, setStatus] = useState(ALL)

  const [districts, statuses] = useMemo(() => {
    const options = (key: "district" | "dropoutStatus") =>
      [...new Set(contacts.map((c) => c.details?.[key]?.trim() ?? "").filter(Boolean))].sort((x, y) => x.localeCompare(y))
    return [options("district"), options("dropoutStatus")]
  }, [contacts])

  // Keeps the order of the file (Sl no)
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return contacts.filter((c) => {
      const d = c.details ?? {}
      if (district !== ALL && d.district?.trim() !== district) return false
      if (status !== ALL && d.dropoutStatus?.trim() !== status) return false
      if (!q) return true
      return [c.name, c.phone, d.school, d.district, d.fatherName, d.address].some((v) => v?.toLowerCase().includes(q))
    })
  }, [contacts, query, district, status])
  // Only ticked leads you can see are deleted, never ones hidden by a search or filter
  const selectedShown = shown.filter((c) => selected.has(c.id))

  return (
    <>
      <div className="flex flex-col gap-2 border-b p-4 sm:flex-row sm:flex-wrap sm:items-center">
        <SearchBox value={query} onChange={setQuery} placeholder="Search name, phone, school, district…" />
        {districts.length > 1 && (
          <Select value={district} onValueChange={setDistrict}>
            <SelectTrigger className="h-8 sm:w-40" aria-label="Filter by district">
              <SelectValue placeholder="All districts" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All districts</SelectItem>
              {districts.map((d) => (
                <SelectItem key={d} value={d}>
                  {d}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        {statuses.length > 1 && (
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="h-8 sm:w-40" aria-label="Filter by dropout or never enrolled">
              <SelectValue placeholder="Any status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Any status</SelectItem>
              {statuses.map((d) => (
                <SelectItem key={d} value={d}>
                  {d}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2 border-b px-4 py-2">
        <Button variant="outline" size="sm" onClick={onAddMore} disabled={importing}>
          {importing ? <Loader2Icon className="animate-spin" /> : <FileUpIcon />} Add another file
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={!shown.length}
          onClick={() => exportLeads(shown, `leads-${todayISO()}.xlsx`)}
          title="Download the leads shown, with every column, as an Excel file"
        >
          <DownloadIcon /> Download Excel
        </Button>
        <Button
          variant="destructive"
          size="sm"
          className="ml-auto"
          disabled={!selectedShown.length}
          onClick={() => onDelete(new Set(selectedShown.map((c) => c.id)))}
          title="Tick leads, then delete them from this list"
        >
          <Trash2Icon /> Delete selected{selectedShown.length ? ` (${selectedShown.length})` : ""}
        </Button>
      </div>
      <PickList
        items={shown}
        all={contacts}
        selected={selected}
        onChange={onChange}
        sent={sent}
        empty={<EmptyList title="No leads match" text="Try a different search or filter." />}
      />
    </>
  )
}

/** Downloads leads with every column read from the file. */
async function exportLeads(leads: Recipient[], filename: string) {
  const XLSX = await import("xlsx")
  const header = ["Name", "Phone", ...LEAD_FIELDS.map((f) => f.label), "Already admitted"]
  const rows = leads.map((l) => [
    l.name,
    l.phone,
    ...LEAD_FIELDS.map((f) => l.details?.[f.key] ?? ""),
    l.admitted ? "Yes" : "",
  ])
  // Sl no first, as in the original sheet
  const order = [2, 0, 1, ...header.map((_, i) => i).slice(3)]
  const sheet = XLSX.utils.aoa_to_sheet([header, ...rows].map((r) => order.map((i) => r[i])))
  sheet["!cols"] = order.map((i) => ({ wch: Math.max(10, Math.min(36, ...[header, ...rows].map((r) => String(r[i] ?? "").length + 2))) }))
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, sheet, "Leads")
  XLSX.writeFile(wb, filename)
}

function DropZone({
  importing,
  onPick,
  onFile,
}: {
  importing: boolean
  onPick: () => void
  onFile: (file: File | undefined) => void
}) {
  const [over, setOver] = useState(false)
  return (
    <div className="p-4">
      <button
        type="button"
        onClick={onPick}
        disabled={importing}
        onDragOver={(e) => {
          e.preventDefault()
          setOver(true)
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setOver(false)
          onFile(e.dataTransfer.files[0])
        }}
        className={cn(
          "flex w-full flex-col items-center gap-3 rounded-xl border-2 border-dashed px-4 py-12 text-center transition-colors hover:border-primary/50 hover:bg-primary/5",
          over && "border-primary bg-primary/5"
        )}
      >
        <div className="grid size-12 place-items-center rounded-full bg-primary/10 text-primary">
          {importing ? <Loader2Icon className="size-6 animate-spin" /> : <FileSpreadsheetIcon className="size-6" />}
        </div>
        <div>
          <p className="font-medium">{importing ? "Reading file…" : "Drop a PDF or Excel file here, or click to choose"}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            .pdf, .xlsx, .xls or .csv · name, phone, father&apos;s name, school, class, district and dropout details are
            picked out automatically
          </p>
        </div>
      </button>
      <p className="mt-3 flex items-start gap-1.5 text-xs text-muted-foreground">
        <InfoIcon className="mt-px size-3.5 shrink-0" />
        Leads are kept apart from your admitted students and are never added to the Students list. The file is read on this
        computer and isn&apos;t uploaded or saved; leads stay here until you reload the page.
      </p>
    </div>
  )
}

function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="relative flex-1 sm:min-w-48">
      <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => e.key === "Escape" && onChange("")}
        placeholder={placeholder}
        className="h-8 pr-8 pl-8"
        aria-label="Search"
      />
      {value && (
        <button
          onClick={() => onChange("")}
          className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
          aria-label="Clear search"
        >
          <XIcon className="size-3.5" />
        </button>
      )}
    </div>
  )
}

function EmptyList({ title, text }: { title: string; text: string }) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-14 text-center">
      <div className="grid size-12 place-items-center rounded-full bg-muted">
        <UserRoundSearchIcon className="size-6 text-muted-foreground" />
      </div>
      <div>
        <p className="font-medium">{title}</p>
        <p className="text-sm text-muted-foreground">{text}</p>
      </div>
    </div>
  )
}

/** Checkbox list with "select all shown". Selection is shared between the Students and From file tabs. */
function PickList({
  items,
  all,
  selected,
  onChange,
  sent,
  empty,
}: {
  items: Recipient[]
  /** Everyone on this page (including people hidden by a filter) — "Clear selection" only clears these */
  all: Recipient[]
  selected: Set<string>
  onChange: (next: Set<string>) => void
  sent: Set<string>
  empty: React.ReactNode
}) {
  if (items.length === 0) return empty

  const shownSelected = items.filter((s) => selected.has(s.id)).length
  const allShownChecked = shownSelected === items.length
  const headerState = allShownChecked ? true : shownSelected > 0 ? "indeterminate" : false

  const toggle = (id: string) => {
    const next = new Set(selected)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    onChange(next)
  }
  const toggleShown = () => {
    const next = new Set(selected)
    for (const s of items) {
      if (allShownChecked) next.delete(s.id)
      else next.add(s.id)
    }
    onChange(next)
  }

  return (
    <>
      <div className="flex items-center gap-3 border-b bg-muted/40 px-4 py-2 text-sm font-medium">
        <label className="flex flex-1 cursor-pointer items-center gap-3 py-0.5">
          <Checkbox checked={headerState} onCheckedChange={toggleShown} aria-label="Select all shown" />
          {allShownChecked ? "Unselect" : "Select"} all {items.length} shown
        </label>
        {all.some((r) => selected.has(r.id)) && (
          <Button
            variant="ghost"
            size="xs"
            className="text-muted-foreground"
            onClick={() => {
              const mine = new Set(all.map((r) => r.id))
              onChange(new Set([...selected].filter((id) => !mine.has(id))))
            }}
          >
            Clear selection
          </Button>
        )}
      </div>

      <ul className="max-h-128 divide-y overflow-y-auto">
        {items.map((s) => {
          const checked = selected.has(s.id)
          const due = s.due ?? 0
          return (
            <li key={s.id}>
              <label
                className={cn(
                  "flex cursor-pointer items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50",
                  checked && "bg-primary/5 hover:bg-primary/10"
                )}
              >
                <Checkbox checked={checked} onCheckedChange={() => toggle(s.id)} aria-label={`Select ${s.name || s.phone}`} />
                <div className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                  {s.name ? initials(s.name) : "?"}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 truncate font-medium">
                    {s.name || <span className="font-normal text-muted-foreground italic">No name</span>}
                    {s.details && <PersonMeta details={s.details} />}
                    {sent.has(s.id) && checked && <CheckCheckIcon className="size-4 text-sky-500" aria-label="Sent" />}
                  </p>
                  <p className="truncate text-sm text-muted-foreground tabular-nums">
                    {formatPhone(s.phone)}
                    {s.course ? ` · ${s.course}` : ""}
                    {s.details?.fatherName ? ` · Father: ${s.details.fatherName}` : ""}
                  </p>
                  {s.details && <LeadChips details={s.details} />}
                </div>
                {s.source === "file" ? (
                  s.admitted && (
                    <Badge className="shrink-0 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400" title="This number is already an admitted student">
                      <CheckIcon /> Admitted
                    </Badge>
                  )
                ) : due > 0 ? (
                  <span className="shrink-0 text-sm font-semibold text-rose-600 tabular-nums dark:text-rose-400">
                    {formatINR(due)}
                  </span>
                ) : (
                  <Badge className="shrink-0 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
                    <CheckIcon /> Paid
                  </Badge>
                )}
              </label>
            </li>
          )
        })}
      </ul>
    </>
  )
}

function PersonMeta({ details }: { details: LeadDetails }) {
  const parts = [details.gender, details.age && `${details.age} yrs`].filter(Boolean)
  if (!parts.length) return null
  return <span className="text-xs font-normal text-muted-foreground">· {parts.join(", ")}</span>
}

/** School, class, district and dropout details of a lead, as small chips. */
function LeadChips({ details: d }: { details: LeadDetails }) {
  const chips = [
    d.school,
    d.className && `Class ${d.className}`,
    d.passoutYear && `Passout ${d.passoutYear}`,
    d.district,
    d.dropoutStatus && (d.dropoutPeriod ? `${d.dropoutStatus} · ${d.dropoutPeriod}` : d.dropoutStatus),
    d.lastClass && `Last class ${d.lastClass}`,
  ].filter(Boolean) as string[]
  if (!chips.length) return null
  return (
    <div className="mt-1.5 flex flex-wrap gap-1" title={d.address}>
      {chips.map((c, i) => (
        <span key={i} className="max-w-56 truncate rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
          {c}
        </span>
      ))}
    </div>
  )
}

/* ───────────────────────── Step 2: write the message ───────────────────────── */

function ComposeCard({
  mode,
  message,
  onChange,
  recipients,
  onPreview,
  onSend,
  canSend,
}: {
  mode: MessagesMode
  message: string
  onChange: (text: string) => void
  recipients: Recipient[]
  onPreview: () => void
  onSend: () => void
  canSend: boolean
}) {
  const ref = useRef<HTMLTextAreaElement>(null)
  // Where the cursor was last in the message; until the user clicks into it, details go at the end
  const cursor = useRef<{ start: number; end: number } | null>(null)

  /** Puts {placeholder} where the cursor is (or at the end). */
  const insert = (token: string) => {
    const el = ref.current
    const start = Math.min(cursor.current?.start ?? message.length, message.length)
    const end = Math.min(cursor.current?.end ?? message.length, message.length)
    cursor.current = { start: start + token.length, end: start + token.length }
    const next = message.slice(0, start) + token + message.slice(end)
    onChange(next.slice(0, MAX_LENGTH))
    requestAnimationFrame(() => {
      el?.focus()
      el?.setSelectionRange(start + token.length, start + token.length)
    })
  }

  const templates = templatesFor(mode)
  const activeTemplate = templates.find((t) => t.text === message)?.id
  const blanks = blankPlaceholders(message, recipients)

  return (
    <Card>
      <CardHeader className="border-b">
        <StepTitle n={2} title="Write the message" />
        <CardDescription>The same message goes to everyone you selected.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">Start from a template</p>
          <div className="flex flex-wrap gap-1.5">
            {templates.map((t) => (
              <Button
                key={t.id}
                variant={activeTemplate === t.id ? "secondary" : "outline"}
                size="sm"
                onClick={() => {
                  cursor.current = null
                  onChange(t.text)
                }}
                aria-pressed={activeTemplate === t.id}
              >
                {t.label}
              </Button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <Textarea
            ref={ref}
            value={message}
            onChange={(e) => onChange(e.target.value.slice(0, MAX_LENGTH))}
            onSelect={(e) => (cursor.current = { start: e.currentTarget.selectionStart, end: e.currentTarget.selectionEnd })}
            placeholder="Type your message…"
            className="min-h-48 resize-y"
            aria-label="Message"
          />
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>
              *bold* · _italic_ · ~strike~
            </span>
            <span className={cn("tabular-nums", message.length >= MAX_LENGTH && "text-destructive")}>
              {message.length}/{MAX_LENGTH}
            </span>
          </div>
        </div>

        <div className="space-y-2">
          <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <BracesIcon className="size-3.5" /> Add details (filled in for each person)
          </p>
          {/* Only the details this page's people have */}
          <div className="flex flex-wrap items-center gap-1.5">
            {PLACEHOLDERS.filter((p) => p.for === "both" || p.for === mode).map((p) => (
              <Button key={p.key} variant="outline" size="xs" onClick={() => insert(`{${p.key}}`)} title={`e.g. ${p.example}`}>
                + {p.label}
              </Button>
            ))}
          </div>
        </div>

        {blanks.length > 0 && (
          <div className="flex gap-2 rounded-lg bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
            <InfoIcon className="mt-px size-3.5 shrink-0" />
            <p>
              Some selected people don&apos;t have these details, so they&apos;ll be blank in their message:{" "}
              {blanks.map((b) => `{${b.key}} for ${b.count}`).join(", ")}. Preview to check, or remove them from the message.
            </p>
          </div>
        )}

        <div className="grid gap-2 border-t pt-4 sm:grid-cols-2">
          <Button variant="outline" onClick={onPreview} disabled={!message.trim()}>
            <EyeIcon /> Preview
          </Button>
          <Button className="bg-[#25D366] text-white hover:bg-[#1ebe5b]" onClick={onSend} disabled={!canSend}>
            <SendIcon /> Send to {recipients.length}
          </Button>
        </div>
        {!recipients.length && (
          <p className="text-center text-xs text-muted-foreground">Select at least one person to send.</p>
        )}
      </CardContent>
    </Card>
  )
}

function StepTitle({ n, title }: { n: number; title: string }) {
  return (
    <CardTitle className="flex items-center gap-2 text-base">
      <span className="grid size-6 place-items-center rounded-full bg-primary text-xs text-primary-foreground">{n}</span>
      {title}
    </CardTitle>
  )
}

/* ───────────────────────── Preview ───────────────────────── */

function PreviewDialog({
  open,
  onOpenChange,
  message,
  recipients,
  onSend,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  message: string
  recipients: Recipient[]
  onSend: () => void
}) {
  const [index, setIndex] = useState(0)
  const list = recipients.length ? recipients : [SAMPLE]
  const i = Math.min(index, list.length - 1)
  const student = list[i]!

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-md">
        <DialogHeader className="p-4">
          <DialogTitle>Message preview</DialogTitle>
          <DialogDescription>
            {recipients.length
              ? "This is how the message will look on WhatsApp."
              : "Nobody selected yet — showing a sample student."}
          </DialogDescription>
        </DialogHeader>

        {recipients.length > 1 && (
          <div className="flex items-center justify-between gap-2 border-y bg-muted/40 px-4 py-2 text-sm">
            <Button variant="ghost" size="icon-sm" disabled={i === 0} onClick={() => setIndex(i - 1)} aria-label="Previous person">
              <ChevronLeftIcon />
            </Button>
            <span className="truncate text-muted-foreground">
              Person <span className="font-medium text-foreground tabular-nums">{i + 1}</span> of {list.length}
            </span>
            <Button
              variant="ghost"
              size="icon-sm"
              disabled={i >= list.length - 1}
              onClick={() => setIndex(i + 1)}
              aria-label="Next person"
            >
              <ChevronRightIcon />
            </Button>
          </div>
        )}

        <WhatsAppMock student={student} text={fillMessage(message, student)} />

        <DialogFooter className="m-0 rounded-none">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Edit message
          </Button>
          {recipients.length > 0 && (
            <Button className="bg-[#25D366] text-white hover:bg-[#1ebe5b]" onClick={onSend}>
              <SendIcon /> Looks good — send
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** A WhatsApp-style chat screen with the message as a sent bubble. */
function WhatsAppMock({ student, text }: { student: Recipient; text: string }) {
  const time = new Date().toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })
  return (
    <div className="border-t">
      <div className="flex items-center gap-3 bg-[#008069] px-4 py-2.5 text-white dark:bg-[#202c33]">
        <div className="grid size-9 shrink-0 place-items-center rounded-full bg-white/20 text-xs font-semibold">
          {student.name ? initials(student.name) : "?"}
        </div>
        <div className="min-w-0">
          <p className="truncate font-medium">{student.name || "No name"}</p>
          <p className="text-xs text-white/75 tabular-nums">+91 {formatPhone(student.phone)}</p>
        </div>
      </div>
      <div
        className="max-h-[50vh] min-h-56 overflow-y-auto bg-[#efeae2] px-3 py-4 dark:bg-[#0b141a]"
        style={{
          backgroundImage: "radial-gradient(rgb(0 0 0 / 0.05) 1px, transparent 1px)",
          backgroundSize: "14px 14px",
        }}
      >
        <div className="mx-auto mb-3 w-fit rounded-md bg-white/90 px-2.5 py-1 text-[11px] text-neutral-500 shadow-sm dark:bg-[#182229] dark:text-neutral-400">
          TODAY
        </div>
        <div className="ml-auto w-fit max-w-[85%] rounded-lg rounded-tr-none bg-[#d9fdd3] px-2.5 pt-1.5 pb-1 text-[14.2px] leading-snug text-neutral-900 shadow-sm dark:bg-[#005c4b] dark:text-neutral-100">
          <p className="wrap-break-word whitespace-pre-wrap">{text.trim() ? formatWhatsApp(text) : " "}</p>
          <p className="-mt-0.5 flex items-center justify-end gap-1 text-[11px] text-neutral-500 dark:text-neutral-300/70">
            {time}
            <CheckCheckIcon className="size-4 text-sky-500" />
          </p>
        </div>
      </div>
    </div>
  )
}

/** Shows *bold*, _italic_ and ~strike~ the way WhatsApp does. */
function formatWhatsApp(text: string): React.ReactNode[] {
  const out: React.ReactNode[] = []
  const re = /([*_~])([^*_~\n]+?)\1/g
  let last = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index))
    const inner = m[2]!
    const key = m.index
    if (m[1] === "*") out.push(<strong key={key}>{inner}</strong>)
    else if (m[1] === "_") out.push(<em key={key}>{inner}</em>)
    else out.push(<s key={key}>{inner}</s>)
    last = re.lastIndex
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

/* ───────────────────────── Send ───────────────────────── */

function SendDialog({
  open,
  onOpenChange,
  message,
  recipients,
  sent,
  onSent,
  onReset,
  onFinish,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  message: string
  recipients: Recipient[]
  sent: Set<string>
  onSent: (id: string) => void
  onReset: () => void
  onFinish: () => void
}) {
  const done = recipients.filter((s) => sent.has(s.id)).length
  const next = recipients.find((s) => !sent.has(s.id))
  const progress = recipients.length ? (done / recipients.length) * 100 : 0

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MessageCircleIcon className="size-5 text-[#25D366]" /> Send on WhatsApp
          </DialogTitle>
          <DialogDescription>
            Each click opens WhatsApp with the message already typed — press <b>Send</b> there, then come back for the next
            person.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">
              <span className="font-semibold text-foreground tabular-nums">{done}</span> of {recipients.length} opened
            </span>
            {done > 0 && (
              <Button variant="ghost" size="xs" className="text-muted-foreground" onClick={onReset}>
                <RotateCcwIcon /> Start over
              </Button>
            )}
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-[#25D366] transition-all" style={{ width: `${progress}%` }} />
          </div>
        </div>

        {next ? (
          <Button size="lg" className="h-11 bg-[#25D366] text-white hover:bg-[#1ebe5b]" asChild>
            <a href={whatsappUrl(next.phone, fillMessage(message, next))} target="_blank" rel="noreferrer" onClick={() => onSent(next.id)}>
              <SendIcon /> Send to {next.name || formatPhone(next.phone)}
            </a>
          </Button>
        ) : (
          <div className="flex items-center gap-3 rounded-lg bg-emerald-500/10 p-3 text-sm text-emerald-800 dark:text-emerald-300">
            <CheckCheckIcon className="size-5 shrink-0" />
            <p>WhatsApp has been opened for all {recipients.length}. Make sure you pressed Send in each chat.</p>
          </div>
        )}

        <ul className="-mx-4 max-h-72 divide-y overflow-y-auto border-y">
          {recipients.map((s) => {
            const isSent = sent.has(s.id)
            return (
              <li key={s.id} className={cn("flex items-center gap-3 px-4 py-2.5", next?.id === s.id && "bg-muted/50")}>
                <div
                  className={cn(
                    "grid size-8 shrink-0 place-items-center rounded-full text-xs font-semibold",
                    isSent ? "bg-[#25D366]/15 text-[#128C7E]" : "bg-primary/10 text-primary"
                  )}
                >
                  {isSent ? <CheckIcon className="size-4" /> : s.name ? initials(s.name) : "?"}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{s.name || <span className="text-muted-foreground italic">No name</span>}</p>
                  <p className="text-xs text-muted-foreground tabular-nums">+91 {formatPhone(s.phone)}</p>
                </div>
                <Button variant={isSent ? "ghost" : "outline"} size="sm" asChild>
                  <a href={whatsappUrl(s.phone, fillMessage(message, s))} target="_blank" rel="noreferrer" onClick={() => onSent(s.id)}>
                    {isSent ? (
                      <>
                        <RotateCcwIcon /> Again
                      </>
                    ) : (
                      <>
                        <SendIcon /> Open
                      </>
                    )}
                  </a>
                </Button>
              </li>
            )
          })}
        </ul>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          {!next && recipients.length > 0 && <Button onClick={onFinish}>Done — clear selection</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
