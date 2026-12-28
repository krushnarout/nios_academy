import { CloudOffIcon } from "lucide-react"

import { Card } from "@/components/ui/card"

/** Shown when the Google Sheet can't be read — explains the most likely fix. */
export function DashboardError({ error }: { error: unknown }) {
  const e = error as { code?: number | string; status?: number; message?: string }
  const code = Number(e.status ?? e.code)
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL

  let title = "Couldn't load students from Google Sheets"
  let help: React.ReactNode = "Check your internet connection and the values in .env.local, then reload the page."

  if (code === 403) {
    title = "The dashboard doesn't have access to your Google Sheet"
    help = (
      <>
        Open the sheet → <b>Share</b> → add <code className="rounded bg-muted px-1 break-all">{email}</code> as an{" "}
        <b>Editor</b>. Also make sure the Google Sheets API is enabled in your Google Cloud project.
      </>
    )
  } else if (code === 404) {
    title = "Google Sheet not found"
    help = "GOOGLE_SHEET_ID in .env.local doesn't match a sheet. Copy the ID from the sheet's URL (between /d/ and /edit)."
  } else if (e.message?.match(/DECODER|PEM|private key|invalid_grant/i)) {
    title = "The service account key is invalid"
    help = "Copy the private_key value from the JSON key file again into GOOGLE_PRIVATE_KEY (keep it in double quotes)."
  }

  return (
    <Card className="mx-auto max-w-xl items-center gap-3 px-6 py-12 text-center">
      <div className="grid size-12 place-items-center rounded-full bg-destructive/10 text-destructive">
        <CloudOffIcon className="size-6" />
      </div>
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="text-sm text-muted-foreground">{help}</p>
      <p className="text-xs text-muted-foreground">See SETUP.md for the full steps.</p>
    </Card>
  )
}
