/**
 * One-click installer for the office laptop. Started by install-windows.bat / install-mac.command
 * (double-click), so nobody has to type commands. Safe to run again: it is also how updates are installed.
 *
 * 1. Checks Node.js   2. Creates .env.local (asks for the staff password) if needed
 * 3. npm ci           4. npm run build
 * 5. Desktop shortcut + optional start at login   6. Starts the dashboard
 */
import { spawn, spawnSync } from "node:child_process"
import { randomBytes } from "node:crypto"
import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { createInterface } from "node:readline/promises"
import { fileURLToPath } from "node:url"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
process.chdir(root)

const isWindows = process.platform === "win32"
const isMac = process.platform === "darwin"
const rl = createInterface({ input: process.stdin, output: process.stdout })

const step = (n, text) => console.log(`\n=== Step ${n} of 5: ${text} ===\n`)
const fail = (text) => {
  console.error(`\n*** ${text}\n`)
  process.exit(1)
}
const yes = async (question) => !/^n/i.test((await rl.question(`${question} [Y/n] `)).trim())

/** Runs npm with the output shown in this window. */
function npm(...args) {
  // shell: Windows only runs npm.cmd through cmd.exe
  const res = spawnSync("npm", args, { stdio: "inherit", shell: true })
  return res.status === 0
}

console.log("NIOS Dashboard installer")
console.log(`Folder: ${root}`)

// ── 1. Node.js ────────────────────────────────────────────────────────────────
step(1, "Checking Node.js")
const [major, minor] = process.versions.node.split(".").map(Number)
if (major < 20 || (major === 20 && minor < 9)) {
  fail(`Node.js ${process.versions.node} is too old. Install the LTS version from https://nodejs.org and run this again.`)
}
console.log(`Node.js ${process.versions.node}: OK`)

// Updating while it runs fails on Windows (its files are in use), so ask for it to be closed first
const running = await fetch(`http://localhost:${process.env.PORT || 3000}/login`, { signal: AbortSignal.timeout(2000) }).then(
  () => true,
  () => false
)
if (running) fail("The dashboard is running. Close its window (or press Ctrl + C in it), then run this again.")

// ── 2. Settings (.env.local) ──────────────────────────────────────────────────
step(2, "Settings")
const ENV = ".env.local"
const envText = existsSync(ENV) ? readFileSync(ENV, "utf8") : readFileSync(".env.example", "utf8")
const envValue = (text, key) => text.match(new RegExp(`^${key}=(.*)$`, "m"))?.[1]?.trim() ?? ""
const setEnv = (text, key, value) =>
  new RegExp(`^${key}=.*$`, "m").test(text)
    ? text.replace(new RegExp(`^${key}=.*$`, "m"), () => `${key}=${value}`)
    : `${text.trimEnd()}\n${key}=${value}\n`

let env = envText
if (!envValue(env, "ADMIN_PASSWORD")) {
  console.log("Choose the staff password (everyone uses this one password to log in).")
  console.log("Use at least 8 letters and numbers. These are also allowed: @ ! % * + - _ . , : ?")
  for (;;) {
    const pw = (await rl.question("Staff password: ")).trim()
    // .env files treat # $ quotes and spaces specially, so keep to characters that are always read as-is
    if (/^[A-Za-z0-9@!%*+\-_.,:?]{8,64}$/.test(pw)) {
      env = setEnv(env, "ADMIN_PASSWORD", pw)
      break
    }
    console.log("That password can't be used. Use 8 to 64 letters and numbers, without spaces, # or $.")
  }
}
if (envValue(env, "SESSION_SECRET").length < 32) {
  env = setEnv(env, "SESSION_SECRET", randomBytes(32).toString("base64"))
}
if (env !== envText || !existsSync(ENV)) writeFileSync(ENV, env)
console.log("Staff login: OK")
const privateKey = envValue(env, "GOOGLE_PRIVATE_KEY")
const sheetsReady =
  envValue(env, "GOOGLE_SHEET_ID") &&
  envValue(env, "GOOGLE_SERVICE_ACCOUNT_EMAIL") &&
  privateKey.includes("PRIVATE KEY") &&
  !privateKey.includes("\\n...\\n") // the placeholder from .env.example
if (sheetsReady) {
  console.log("Google Sheet: keys found")
} else {
  console.log("Google Sheet: NOT connected. Students will be saved on this laptop only (demo mode).")
  console.log("              To connect it, follow SETUP.md section 2, then run this installer again.")
}

// ── 3. Packages ───────────────────────────────────────────────────────────────
step(3, "Downloading what the dashboard needs (2-5 minutes, needs internet)")
if (!npm("ci", "--no-audit", "--no-fund")) {
  fail("Download failed. Check the internet connection (or try a phone hotspot) and run this again.")
}

// ── 4. Build ──────────────────────────────────────────────────────────────────
step(4, "Preparing the dashboard (about a minute)")
if (!npm("run", "build")) fail("Preparing failed. Take a photo of the messages above and send it to the developer.")

// ── 5. Shortcuts ──────────────────────────────────────────────────────────────
step(5, "Shortcuts")
const startScript = join(root, isWindows ? "start-dashboard.bat" : "start-dashboard.command")

if (isWindows) {
  // Paths go in through environment variables, so folder names with spaces or quotes can't break the command
  const shortcut = (folder, name, args, minimized) =>
    spawnSync(
      "powershell.exe",
      [
        "-NoProfile",
        "-ExecutionPolicy",
        "Bypass",
        "-Command",
        "$s = (New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path ([Environment]::GetFolderPath($env:SC_FOLDER)) $env:SC_NAME));" +
          "$s.TargetPath = $env:SC_TARGET; $s.Arguments = $env:SC_ARGS; $s.WorkingDirectory = $env:SC_DIR;" +
          "$s.WindowStyle = [int]$env:SC_STYLE; $s.Save()",
      ],
      {
        stdio: "inherit",
        env: {
          ...process.env,
          SC_FOLDER: folder,
          SC_NAME: name,
          SC_TARGET: startScript,
          SC_ARGS: args,
          SC_DIR: root,
          SC_STYLE: minimized ? "7" : "1",
        },
      }
    ).status === 0

  console.log(shortcut("Desktop", "NIOS Dashboard.lnk", "", false) ? 'Desktop icon "NIOS Dashboard": added' : "Could not add the desktop icon.")
  if (await yes("Start the dashboard automatically every time this laptop starts?")) {
    console.log(shortcut("Startup", "NIOS Dashboard.lnk", "/background", true) ? "Auto-start: on" : "Could not turn on auto-start.")
  }
} else if (isMac) {
  console.log(`To start the dashboard, double-click start-dashboard.command in ${root}`)
  if (await yes("Start the dashboard automatically every time you log in to this Mac?")) {
    const ok =
      spawnSync("osascript", [
        "-e",
        `tell application "System Events" to make login item at end with properties {path:${JSON.stringify(startScript)}, hidden:true}`,
      ]).status === 0
    console.log(ok ? "Auto-start: on" : "Could not turn on auto-start (allow Terminal to control System Events, then run this again).")
  }
}

rl.close()

// ── Start it ──────────────────────────────────────────────────────────────────
console.log("\nAll done! Starting the dashboard in a new window. The browser opens by itself in a few seconds.")
console.log("Next time, use the NIOS Dashboard icon" + (isWindows ? " on the Desktop." : " (start-dashboard.command)."))
if (isWindows) {
  spawn("cmd.exe", ["/c", "start", '""', `"${startScript}"`], { detached: true, stdio: "ignore", windowsVerbatimArguments: true }).unref()
} else {
  spawn("open", [startScript], { detached: true, stdio: "ignore" }).unref()
}
