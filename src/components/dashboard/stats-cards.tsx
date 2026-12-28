import { CalendarPlusIcon, IndianRupeeIcon, TrendingDownIcon, TrendingUpIcon, UsersIcon, WalletIcon } from "lucide-react"

import { Card } from "@/components/ui/card"
import { lastMonths } from "@/lib/format"
import { formatINR, type Student } from "@/lib/student"
import { cn } from "@/lib/utils"

export function StatsCards({ students }: { students: Student[] }) {
  const [prev, current] = lastMonths(2)
  const thisMonth = students.filter((s) => s.date.startsWith(current.key)).length
  const lastMonth = students.filter((s) => s.date.startsWith(prev.key)).length
  const withDue = students.filter((s) => s.due > 0)
  const totalDue = withDue.reduce((sum, s) => sum + s.due, 0)
  const change = lastMonth === 0 ? null : Math.round(((thisMonth - lastMonth) / lastMonth) * 100)

  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      <Stat
        icon={UsersIcon}
        label="Total students"
        value={students.length.toLocaleString("en-IN")}
        hint={`${thisMonth} joined in ${current.label}`}
        tone="primary"
      />
      <Stat
        icon={CalendarPlusIcon}
        label="This month"
        value={thisMonth.toLocaleString("en-IN")}
        hint={
          change === null ? (
            `${lastMonth} last month`
          ) : (
            <span className={cn("inline-flex items-center gap-1", change >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400")}>
              {change >= 0 ? <TrendingUpIcon className="size-3.5" /> : <TrendingDownIcon className="size-3.5" />}
              {change >= 0 ? "+" : ""}
              {change}% vs {prev.label}
            </span>
          )
        }
        tone="sky"
      />
      <Stat
        icon={WalletIcon}
        label="Students with dues"
        value={withDue.length.toLocaleString("en-IN")}
        hint={students.length ? `${Math.round((withDue.length / students.length) * 100)}% of all students` : "—"}
        tone="amber"
      />
      <Stat
        icon={IndianRupeeIcon}
        label="Total pending"
        value={formatINR(totalDue)}
        hint={withDue.length ? `Avg ${formatINR(totalDue / withDue.length)} per student` : "All fees cleared"}
        tone="rose"
      />
    </div>
  )
}

const tones = {
  primary: "bg-primary/10 text-primary",
  sky: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
  amber: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  rose: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
}

function Stat({
  icon: Icon,
  label,
  value,
  hint,
  tone,
}: {
  icon: React.ComponentType<{ className?: string }>
  label: string
  value: string
  hint: React.ReactNode
  tone: keyof typeof tones
}) {
  return (
    <Card className="gap-3 px-4 transition-shadow hover:shadow-md sm:px-5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm text-muted-foreground">{label}</span>
        <span className={cn("grid size-8 place-items-center rounded-lg", tones[tone])}>
          <Icon className="size-4" />
        </span>
      </div>
      <div className="truncate text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">{value}</div>
      <div className="truncate text-xs text-muted-foreground">{hint}</div>
    </Card>
  )
}
