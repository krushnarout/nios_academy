import { ExternalLinkIcon } from "lucide-react"

import { Button } from "@/components/ui/button"

export function PageHeader({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children?: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  )
}

export function OpenSheetButton({ sheetUrl }: { sheetUrl: string | null }) {
  if (!sheetUrl) return null
  return (
    <Button variant="outline" size="lg" asChild>
      <a href={sheetUrl} target="_blank" rel="noreferrer">
        <ExternalLinkIcon /> Open Google Sheet
      </a>
    </Button>
  )
}
