/**
 * Opens the dashboard in the browser as soon as it answers (started in the background by start-dashboard.*).
 * Gives up quietly after 2 minutes.
 */
import { exec } from "node:child_process"

const url = `http://localhost:${process.env.PORT || 3000}`
const open = { win32: `start "" "${url}"`, darwin: `open "${url}"` }[process.platform] ?? `xdg-open "${url}"`

for (let i = 0; i < 120; i++) {
  const up = await fetch(`${url}/login`, { signal: AbortSignal.timeout(2000) }).then(
    (res) => res.ok,
    () => false
  )
  if (up) {
    exec(open)
    break
  }
  await new Promise((resolve) => setTimeout(resolve, 1000))
}
