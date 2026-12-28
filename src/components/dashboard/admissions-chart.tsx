"use client"

import { useMemo, useState } from "react"
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"

import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { lastMonths } from "@/lib/format"
import { formatINR, type Student } from "@/lib/student"

type Metric = "admissions" | "due"

const chartConfig = {
  admissions: { label: "Admissions", color: "var(--chart-1)" },
  due: { label: "Pending due", color: "var(--chart-2)" },
} satisfies ChartConfig

export function AdmissionsChart({ students, className }: { students: Student[]; className?: string }) {
  const [metric, setMetric] = useState<Metric>("admissions")
  const [range, setRange] = useState("6")

  const data = useMemo(() => {
    return lastMonths(Number(range)).map((m) => {
      const inMonth = students.filter((s) => s.date.startsWith(m.key))
      return {
        month: m.label,
        full: m.full,
        admissions: inMonth.length,
        due: inMonth.reduce((sum, s) => sum + s.due, 0),
      }
    })
  }, [students, range])

  const total = data.reduce((sum, d) => sum + d[metric], 0)

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>{metric === "admissions" ? "Admissions per month" : "Pending dues by admission month"}</CardTitle>
        <CardDescription>
          {metric === "admissions"
            ? `${total} admissions in the last ${range} months`
            : `${formatINR(total)} pending from the last ${range} months`}
        </CardDescription>
        <CardAction className="flex flex-col items-end gap-2 sm:flex-row">
          <Tabs value={metric} onValueChange={(v) => setMetric(v as Metric)}>
            <TabsList>
              <TabsTrigger value="admissions">Admissions</TabsTrigger>
              <TabsTrigger value="due">Dues</TabsTrigger>
            </TabsList>
          </Tabs>
          <Tabs value={range} onValueChange={setRange}>
            <TabsList>
              <TabsTrigger value="6">6M</TabsTrigger>
              <TabsTrigger value="12">12M</TabsTrigger>
            </TabsList>
          </Tabs>
        </CardAction>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} className="aspect-auto h-64 w-full">
          <BarChart data={data} margin={{ left: 4, right: 4, top: 8 }}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} />
            <YAxis
              tickLine={false}
              axisLine={false}
              width={metric === "due" ? 56 : 28}
              allowDecimals={false}
              tickFormatter={(v: number) =>
                metric === "due" ? (v >= 1000 ? `₹${Math.round(v / 1000)}k` : `₹${v}`) : String(v)
              }
            />
            <ChartTooltip
              cursor={{ fill: "var(--muted)", opacity: 0.6 }}
              content={
                <ChartTooltipContent
                  labelFormatter={(_, payload) => payload?.[0]?.payload?.full}
                  formatter={(value) => (
                    <div className="flex w-full items-center justify-between gap-4">
                      <span className="text-muted-foreground">{chartConfig[metric].label}</span>
                      <span className="font-mono font-medium tabular-nums">
                        {metric === "due" ? formatINR(Number(value)) : String(value)}
                      </span>
                    </div>
                  )}
                />
              }
            />
            <Bar dataKey={metric} fill={`var(--color-${metric})`} radius={[6, 6, 0, 0]} maxBarSize={48} />
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  )
}
