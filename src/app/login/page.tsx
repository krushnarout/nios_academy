import type { Metadata } from "next"

import { Logo } from "@/components/logo"
import { ThemeToggle } from "@/components/theme-toggle"
import { siteConfig } from "@/config"
import { LoginForm } from "./login-form"

export const metadata: Metadata = {
  title: `Log in · ${siteConfig.instituteName}`,
}

export default function LoginPage() {
  return (
    <div className="relative grid min-h-screen place-items-center bg-muted/40 px-4 py-10 dark:bg-background">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>

      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <Logo className="size-20 text-lg" />
          <h1 className="mt-4 text-xl font-semibold tracking-tight">{siteConfig.instituteName}</h1>
          <p className="text-sm text-muted-foreground">{siteConfig.tagline}</p>
        </div>

        <div className="rounded-xl border bg-card p-6 shadow-sm">
          <div className="mb-5">
            <h2 className="font-medium">Staff login</h2>
            <p className="text-sm text-muted-foreground">Enter the password to manage admissions.</p>
          </div>
          <LoginForm />
        </div>

        <p className="mt-6 text-center text-xs text-muted-foreground">Forgot the password? Ask the admin to check .env.local.</p>
      </div>
    </div>
  )
}
