# Setup

> Installing on the office laptop (no Node.js yet)? Follow [nsetup.md](nsetup.md) from start to finish.

## 1. Run the dashboard

```bash
npm install      # first time only
npm run dev
```

Open http://localhost:3000 and log in with the staff password.

### Staff login
The password lives in `.env.local`:

```
ADMIN_PASSWORD=your-password
SESSION_SECRET=a-long-random-string   # generate with: openssl rand -base64 32
```

- To change the password, edit `ADMIN_PASSWORD` and restart `npm run dev`. Everyone is logged out.
- A login lasts 7 days. **Log out** is at the bottom of the sidebar.
- After 5 wrong passwords, login is locked for 15 minutes for that device.

Until Google Sheets is connected, the dashboard runs in **demo mode** and saves records to `.data/students.json` on this computer.

## 2. Connect Google Sheets (one time, about 10 minutes)

### a. Create the sheet
1. Go to https://sheets.new and create an empty sheet. Name it, for example, "Admissions".
2. Copy the ID from the URL: `https://docs.google.com/spreadsheets/d/`**`1AbC...xyz`**`/edit`

The dashboard creates a **Students** tab with the header row automatically. Don't rename or reorder the header columns.

### b. Create a Google Cloud service account
1. Open https://console.cloud.google.com and sign in with the same Google account.
2. Click the project picker (top-left) → **New project** → name it "Admissions Dashboard" → **Create**. Make sure it's selected.
3. Go to **APIs & Services → Library**, search for **Google Sheets API** and click **Enable**.
4. Go to **APIs & Services → Credentials → Create credentials → Service account**.
   Name it `dashboard`, click **Create and continue**, skip the optional steps and click **Done**.
5. Click the new service account → **Keys** tab → **Add key → Create new key → JSON → Create**.
   A `.json` file downloads. **Keep it private.** Anyone with this file can edit your sheet.

### c. Share the sheet with the service account
1. Open the JSON file and copy the `client_email` value (it looks like `dashboard@your-project.iam.gserviceaccount.com`).
2. In your Google Sheet, click **Share**, paste that email, choose **Editor**, untick "Notify people" and click **Share**.

### d. Add the keys to the project
1. Open `.env.local` in the project folder (create it from `.env.example` if it doesn't exist).
2. Add these lines from the JSON file:
   - `GOOGLE_SHEET_ID` is the ID from step a.
   - `GOOGLE_SERVICE_ACCOUNT_EMAIL` is the `client_email` value.
   - `GOOGLE_PRIVATE_KEY` is the `private_key` value. Copy it **with** the double quotes and keep the `\n` characters as they are.
3. Stop the dev server (Ctrl+C) and run `npm run dev` again.

The yellow "Demo mode" banner disappears and an **Open Google Sheet** button appears. Demo records are **not** copied to the sheet automatically.

### e. Move students added in demo mode (if any)
If students were added before the sheet was connected, copy them into it with one command in the project folder:

```
npm run move-to-sheet
```

It only adds rows; nothing already in the sheet is changed. Anyone already there (same name and phone) is skipped, so running it twice is safe. The demo file `.data/students.json` is kept as a backup. Restart the dashboard afterwards to see them.

## 3. Customise

- **Institute name:** edit `src/config.ts`.
- **Logo:** `public/logo.png` (square, transparent background).

## Troubleshooting

| Message on the dashboard | Fix |
| --- | --- |
| "doesn't have access to your Google Sheet" | Share the sheet with the service account email as **Editor** and make sure the Sheets API is enabled. |
| "Google Sheet not found" | `GOOGLE_SHEET_ID` is wrong. Copy it again from the URL. |
| "service account key is invalid" | Copy `private_key` again, including the quotes. |

## Before putting it online

Hosting works on Vercel. In the project settings, add all the env variables from `.env.local`: `ADMIN_PASSWORD`, `SESSION_SECRET` and the 3 Google ones. Use a **strong** password, because anyone on the internet can open the login page.
