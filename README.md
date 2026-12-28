# Admissions Dashboard

Student admission and fee-due tracker for the institute.
Built with Next.js 16, TypeScript, Tailwind CSS and shadcn/ui, with **Google Sheets** as the database.

```bash
npm install
npm run dev      # http://localhost:3000
```

See **[SETUP.md](SETUP.md)** to connect your Google Sheet, change the institute name and add your logo.

## Where things are

| Path | What it is |
| --- | --- |
| `src/config.ts` | Institute name and tagline |
| `public/logo.png` | Your logo (add it here) |
| `src/lib/store/sheets.ts` | Reads and writes the Google Sheet |
| `src/app/actions.ts` | Add, edit, mark paid, delete (server side) |
| `src/components/dashboard/` | Stats cards, chart, table, forms |
