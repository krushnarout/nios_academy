import { LogOutIcon } from "lucide-react"

import { logout } from "@/app/login/actions"
import { Logo } from "@/components/logo"
import { AddStudentShortcut, MobileNav, SidebarNav } from "@/components/sidebar-nav"
import { ThemeToggle } from "@/components/theme-toggle"
import { Button } from "@/components/ui/button"
import { siteConfig } from "@/config"

function Brand() {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Logo />
      <div className="min-w-0 text-left">
        <p className="truncate text-base leading-tight font-semibold">{siteConfig.instituteName}</p>
        <p className="truncate text-xs text-muted-foreground">{siteConfig.tagline}</p>
      </div>
    </div>
  )
}

function SidebarFooter() {
  return (
    <div className="flex items-center justify-between gap-2">
      <form action={logout}>
        <Button type="submit" variant="ghost" className="text-muted-foreground">
          <LogOutIcon /> Log out
        </Button>
      </form>
      <ThemeToggle />
    </div>
  )
}

/** Fixed sidebar on large screens. */
export function AppSidebar() {
  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r bg-background lg:flex">
      <div className="flex h-16 items-center border-b px-4">
        <Brand />
      </div>
      <div className="flex flex-1 flex-col p-3">
        <SidebarNav />
        <div className="mt-auto border-t pt-3">
          <SidebarFooter />
        </div>
      </div>
      <AddStudentShortcut />
    </aside>
  )
}

/** Top bar with a menu button on phones and tablets. */
export function MobileTopBar() {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur-md supports-[backdrop-filter]:bg-background/60 lg:hidden">
      <div className="flex h-16 items-center gap-2 px-4">
        <MobileNav brand={<Brand />} footer={<SidebarFooter />} />
        <Brand />
        <div className="ml-auto">
          <ThemeToggle />
        </div>
      </div>
    </header>
  )
}
