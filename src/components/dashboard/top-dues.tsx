"use client"

import { CheckIcon, MessageCircleIcon, PartyPopperIcon } from "lucide-react"

import type { DashboardStudent } from "@/components/dashboard/use-students"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { initials } from "@/lib/format"
import { whatsappReminderUrl } from "@/lib/whatsapp"
import { formatINR, type Student } from "@/lib/student"

export function TopDues({
  students,
  onMarkPaid,
  className,
}: {
  students: DashboardStudent[]
  onMarkPaid: (s: Student) => void
  className?: string
}) {
  const top = students
    .filter((s) => s.due > 0)
    .sort((a, b) => b.due - a.due)
    .slice(0, 5)

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>Highest pending dues</CardTitle>
        <CardDescription>Send a WhatsApp reminder or mark as paid</CardDescription>
      </CardHeader>
      <CardContent className="flex-1">
        {top.length === 0 ? (
          <div className="flex h-full min-h-48 flex-col items-center justify-center gap-2 text-center text-muted-foreground">
            <PartyPopperIcon className="size-8 text-emerald-500" />
            <p className="text-sm">No pending dues. All fees are cleared!</p>
          </div>
        ) : (
          <ul className="space-y-1">
            {top.map((s) => (
              <li
                key={s.id}
                data-pending={s.pending || undefined}
                className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-muted/60 data-pending:opacity-50"
              >
                <div className="grid size-9 shrink-0 place-items-center rounded-full bg-rose-500/10 text-xs font-semibold text-rose-600 dark:text-rose-400">
                  {initials(s.name)}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{s.name}</p>
                  <p className="truncate text-xs text-muted-foreground">{s.course}</p>
                </div>
                <span className="text-sm font-semibold text-rose-600 tabular-nums dark:text-rose-400">{formatINR(s.due)}</span>
                <div className="flex gap-0.5">
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button variant="ghost" size="icon-sm" asChild disabled={s.pending}>
                        <a href={whatsappReminderUrl(s)} target="_blank" rel="noreferrer" aria-label={`Send WhatsApp reminder to ${s.name}`}>
                          <MessageCircleIcon className="text-emerald-600 dark:text-emerald-400" />
                        </a>
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>WhatsApp reminder</TooltipContent>
                  </Tooltip>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        disabled={s.pending}
                        onClick={() => onMarkPaid(s)}
                        aria-label={`Mark ${s.name}'s due as paid`}
                      >
                        <CheckIcon />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Mark as paid</TooltipContent>
                  </Tooltip>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
