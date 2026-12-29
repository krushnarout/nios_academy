"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import {
  ArrowDownIcon,
  ArrowUpDownIcon,
  ArrowUpIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  DownloadIcon,
  Loader2Icon,
  MessageCircleIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PhoneIcon,
  PlusIcon,
  SearchIcon,
  Trash2Icon,
  UserRoundSearchIcon,
  XIcon,
} from "lucide-react"

import type { DashboardStudent } from "@/components/dashboard/use-students"
import { isTyping, Kbd } from "@/components/dashboard/kbd"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { downloadCSV, formatDate, initials, todayISO } from "@/lib/format"
import { formatINR, type Student } from "@/lib/student"
import { cn } from "@/lib/utils"
import { whatsappReminderUrl } from "@/lib/whatsapp"

type SortKey = "name" | "course" | "due" | "date"
type Status = "all" | "due" | "paid"
const ALL = "__all"
const PAGE_SIZE = 10

export function StudentsTable({
  students,
  courses,
  onAdd,
  onEdit,
  onMarkPaid,
  onDelete,
  onDeleteMany,
}: {
  students: DashboardStudent[]
  courses: string[]
  onAdd: () => void
  onEdit: (s: Student) => void
  onMarkPaid: (s: Student) => void
  onDelete: (s: Student) => void
  /** Asks to delete all ticked students */
  onDeleteMany: (list: Student[]) => void
}) {
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [query, setQueryState] = useState("")
  const [course, setCourseState] = useState(ALL)
  const [status, setStatusState] = useState<Status>("all")
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" }>({ key: "date", dir: "desc" })
  const [page, setPage] = useState(0)

  // Changing a filter always goes back to page 1
  const setQuery = (v: string) => (setQueryState(v), setPage(0))
  const setCourse = (v: string) => (setCourseState(v), setPage(0))
  const setStatus = (v: Status) => (setStatusState(v), setPage(0))
  const searchRef = useRef<HTMLInputElement>(null)

  // Press "/" to jump to search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "/" && !isTyping(e.target)) {
        e.preventDefault()
        searchRef.current?.focus()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  const counts = useMemo(
    () => ({
      all: students.length,
      due: students.filter((s) => s.due > 0).length,
      paid: students.filter((s) => s.due <= 0).length,
    }),
    [students]
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = students.filter((s) => {
      if (
        q &&
        !s.name.toLowerCase().includes(q) &&
        !s.phone.includes(q) &&
        !s.course.toLowerCase().includes(q) &&
        !s.remarks?.toLowerCase().includes(q)
      )
        return false
      if (course !== ALL && s.course !== course) return false
      if (status === "due" && !(s.due > 0)) return false
      if (status === "paid" && s.due > 0) return false
      return true
    })
    const dir = sort.dir === "asc" ? 1 : -1
    return list.sort((a, b) => {
      const cmp =
        sort.key === "due"
          ? a.due - b.due
          : String(a[sort.key]).localeCompare(String(b[sort.key]), undefined, { sensitivity: "base" })
      // tie-break: newest first
      return cmp * dir || b.createdAt.localeCompare(a.createdAt)
    })
  }, [students, query, course, status, sort])

  // Ticks apply to every student that matches the filters (all pages), never to ones hidden by a filter
  const selectable = filtered.filter((s) => !s.pending)
  const selectedShown = selectable.filter((s) => selected.has(s.id))
  const allChecked = selectable.length > 0 && selectedShown.length === selectable.length
  const headerCheck = allChecked ? true : selectedShown.length > 0 ? "indeterminate" : false
  const toggleAll = () => {
    const next = new Set(selected)
    for (const s of selectable) {
      if (allChecked) next.delete(s.id)
      else next.add(s.id)
    }
    setSelected(next)
  }
  const toggle = (id: string) => {
    const next = new Set(selected)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setSelected(next)
  }

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, pageCount - 1)
  const rows = filtered.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE)
  const filteredDue = filtered.reduce((sum, s) => sum + s.due, 0)
  const hasFilters = query !== "" || course !== ALL || status !== "all"

  const toggleSort = (key: SortKey) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "name" || key === "course" ? "asc" : "desc" }))

  const clearFilters = () => {
    setQuery("")
    setCourse(ALL)
    setStatus("all")
  }

  return (
    <Card className="gap-0 py-0">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 border-b p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-semibold">Students</h2>
          <Badge variant="secondary" className="tabular-nums">
            {filtered.length}
          </Badge>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          <Tabs value={status} onValueChange={(v) => setStatus(v as Status)}>
            <TabsList>
              <TabsTrigger value="all">All · {counts.all}</TabsTrigger>
              <TabsTrigger value="due">Due · {counts.due}</TabsTrigger>
              <TabsTrigger value="paid">Paid · {counts.paid}</TabsTrigger>
            </TabsList>
          </Tabs>
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              ref={searchRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Escape" && setQuery("")}
              placeholder="Search name, phone, course, remarks…"
              className="h-8 pr-9 pl-8 sm:w-64"
              aria-label="Search students"
            />
            {query ? (
              <button
                onClick={() => setQuery("")}
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
                aria-label="Clear search"
              >
                <XIcon className="size-3.5" />
              </button>
            ) : (
              <Kbd className="absolute top-1/2 right-2 -translate-y-1/2">/</Kbd>
            )}
          </div>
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
          <Button
            variant="outline"
            disabled={!filtered.length}
            onClick={() => downloadCSV(filtered, `students-${todayISO()}.csv`)}
          >
            <DownloadIcon /> Export
          </Button>
        </div>
      </div>

      {/* Bulk actions for ticked students */}
      {selectedShown.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 border-b bg-primary/5 px-4 py-2.5 text-sm">
          <span className="font-medium tabular-nums">
            {selectedShown.length} selected
            {selectedShown.length > rows.filter((r) => selected.has(r.id)).length && (
              <span className="font-normal text-muted-foreground"> (across pages)</span>
            )}
          </span>
          <Button variant="ghost" size="xs" className="text-muted-foreground" onClick={() => setSelected(new Set())}>
            Clear
          </Button>
          <Button variant="destructive" size="sm" className="ml-auto" onClick={() => onDeleteMany(selectedShown)}>
            <Trash2Icon /> Delete selected ({selectedShown.length})
          </Button>
        </div>
      )}

      {/* Table */}
      {students.length === 0 ? (
        <EmptyState
          title="No admissions yet"
          text="Add your first student to start tracking admissions and dues."
          action={
            <Button onClick={onAdd}>
              <PlusIcon /> New admission
            </Button>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No students match"
          text="Try a different search or clear the filters."
          action={
            <Button variant="outline" onClick={clearFilters}>
              Clear filters
            </Button>
          }
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead className="w-10 pl-4">
                <Checkbox
                  checked={headerCheck}
                  onCheckedChange={toggleAll}
                  disabled={!selectable.length}
                  aria-label={allChecked ? "Unselect all students" : `Select all ${selectable.length} students`}
                />
              </TableHead>
              <SortHead label="Student" k="name" sort={sort} onSort={toggleSort} />
              <TableHead>Phone</TableHead>
              <SortHead label="Course" k="course" sort={sort} onSort={toggleSort} />
              <SortHead label="Due" k="due" sort={sort} onSort={toggleSort} className="text-right" />
              <SortHead label="Admission date" k="date" sort={sort} onSort={toggleSort} />
              <TableHead className="w-12 pr-4">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((s) => (
              <TableRow
                key={s.id}
                data-pending={s.pending || undefined}
                data-state={selected.has(s.id) ? "selected" : undefined}
                className="group data-pending:opacity-60"
              >
                <TableCell className="w-10 pl-4">
                  <Checkbox
                    checked={selected.has(s.id)}
                    onCheckedChange={() => toggle(s.id)}
                    disabled={s.pending}
                    aria-label={`Select ${s.name}`}
                  />
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <div className="grid size-8 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                      {s.pending ? <Loader2Icon className="size-3.5 animate-spin" /> : initials(s.name)}
                    </div>
                    <div className="min-w-0">
                      <button
                        className="font-medium hover:underline disabled:no-underline"
                        onClick={() => onEdit(s)}
                        disabled={s.pending}
                      >
                        {s.name}
                      </button>
                      {s.remarks && (
                        <p className="max-w-64 truncate text-xs text-muted-foreground" title={s.remarks}>
                          {s.remarks}
                        </p>
                      )}
                    </div>
                  </div>
                </TableCell>
                <TableCell>
                  <a href={`tel:${s.phone}`} className="text-muted-foreground tabular-nums hover:text-foreground">
                    {s.phone.replace(/^(\d{5})(\d{5})$/, "$1 $2")}
                  </a>
                </TableCell>
                <TableCell>
                  <Badge variant="outline" className="max-w-56 truncate font-normal">
                    {s.course}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  {s.due > 0 ? (
                    <span className="font-semibold text-rose-600 tabular-nums dark:text-rose-400">{formatINR(s.due)}</span>
                  ) : (
                    <Badge className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
                      <CheckIcon /> Paid
                    </Badge>
                  )}
                  {s.total > 0 && (
                    <p className="text-xs text-muted-foreground tabular-nums">
                      {formatINR(s.paid)} of {formatINR(s.total)} paid
                    </p>
                  )}
                </TableCell>
                <TableCell className="text-muted-foreground">{formatDate(s.date)}</TableCell>
                <TableCell className="pr-4">
                  <RowActions s={s} onEdit={onEdit} onMarkPaid={onMarkPaid} onDelete={onDelete} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      {/* Footer */}
      {filtered.length > 0 && (
        <div className="flex flex-col gap-2 border-t px-4 py-3 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>
            Showing <span className="font-medium text-foreground">{safePage * PAGE_SIZE + 1}</span>–
            <span className="font-medium text-foreground">{safePage * PAGE_SIZE + rows.length}</span> of{" "}
            <span className="font-medium text-foreground">{filtered.length}</span>
            {hasFilters && filteredDue > 0 && (
              <>
                {" "}
                · <span className="text-rose-600 dark:text-rose-400">{formatINR(filteredDue)}</span> pending
              </>
            )}
          </p>
          {pageCount > 1 && (
            <div className="flex items-center gap-1">
              <Button variant="outline" size="icon-sm" disabled={safePage === 0} onClick={() => setPage(safePage - 1)} aria-label="Previous page">
                <ChevronLeftIcon />
              </Button>
              <span className="px-2 tabular-nums">
                {safePage + 1} / {pageCount}
              </span>
              <Button
                variant="outline"
                size="icon-sm"
                disabled={safePage >= pageCount - 1}
                onClick={() => setPage(safePage + 1)}
                aria-label="Next page"
              >
                <ChevronRightIcon />
              </Button>
            </div>
          )}
        </div>
      )}
    </Card>
  )
}

function SortHead({
  label,
  k,
  sort,
  onSort,
  className,
}: {
  label: string
  k: SortKey
  sort: { key: SortKey; dir: "asc" | "desc" }
  onSort: (k: SortKey) => void
  className?: string
}) {
  const active = sort.key === k
  const Icon = !active ? ArrowUpDownIcon : sort.dir === "asc" ? ArrowUpIcon : ArrowDownIcon
  return (
    <TableHead className={className} aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}>
      <button
        onClick={() => onSort(k)}
        className={cn(
          "-mx-1 inline-flex items-center gap-1 rounded px-1 py-0.5 hover:text-foreground",
          active ? "text-foreground" : "text-muted-foreground"
        )}
      >
        {label}
        <Icon className={cn("size-3.5", !active && "opacity-50")} />
      </button>
    </TableHead>
  )
}

function RowActions({
  s,
  onEdit,
  onMarkPaid,
  onDelete,
}: {
  s: DashboardStudent
  onEdit: (s: Student) => void
  onMarkPaid: (s: Student) => void
  onDelete: (s: Student) => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" disabled={s.pending} aria-label={`Actions for ${s.name}`}>
          <MoreHorizontalIcon />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuItem onSelect={() => onEdit(s)}>
          <PencilIcon /> Edit details
        </DropdownMenuItem>
        {s.due > 0 && (
          <>
            <DropdownMenuItem onSelect={() => onMarkPaid(s)}>
              <CheckIcon /> Mark {formatINR(s.due)} as paid
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <a href={whatsappReminderUrl(s)} target="_blank" rel="noreferrer">
                <MessageCircleIcon /> WhatsApp reminder
              </a>
            </DropdownMenuItem>
          </>
        )}
        <DropdownMenuItem asChild>
          <a href={`tel:${s.phone}`}>
            <PhoneIcon /> Call {s.phone}
          </a>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => onDelete(s)}>
          <Trash2Icon /> Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function EmptyState({ title, text, action }: { title: string; text: string; action: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-4 py-16 text-center">
      <div className="grid size-12 place-items-center rounded-full bg-muted">
        <UserRoundSearchIcon className="size-6 text-muted-foreground" />
      </div>
      <div>
        <p className="font-medium">{title}</p>
        <p className="text-sm text-muted-foreground">{text}</p>
      </div>
      {action}
    </div>
  )
}
