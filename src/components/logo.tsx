import { existsSync } from "node:fs"
import path from "node:path"
import Image from "next/image"

import { siteConfig } from "@/config"
import { cn } from "@/lib/utils"

/** Shows public/logo.png if it exists, otherwise the institute initials. */
export function Logo({ className }: { className?: string }) {
  const hasLogo = existsSync(path.join(process.cwd(), "public", siteConfig.logoPath))
  if (hasLogo) {
    return (
      <Image
        src={siteConfig.logoPath}
        alt={`${siteConfig.instituteName} logo`}
        width={56}
        height={56}
        className={cn("size-10 object-contain drop-shadow-sm", className)}
        priority
      />
    )
  }
  const initials = siteConfig.instituteName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("")
  return (
    <div
      className={cn(
        "grid size-10 place-items-center rounded-lg bg-gradient-to-br from-primary to-primary/70 text-sm font-semibold text-primary-foreground shadow-sm",
        className
      )}
    >
      {initials || "IN"}
    </div>
  )
}
