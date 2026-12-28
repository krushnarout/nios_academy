"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import {
  FileSpreadsheetIcon,
  GraduationCapIcon,
  LayoutDashboardIcon,
  MenuIcon,
  MessageCircleIcon,
  UserPlusIcon,
  UsersIcon,
} from "lucide-react"

import { isTyping, Kbd } from "@/components/dashboard/kbd"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { cn } from "@/lib/utils"

const NAV = [
  { href: "/", label: "Overview", icon: LayoutDashboardIcon },
  { href: "/students/new", label: "Add student", icon: UserPlusIcon, shortcut: "N" },
  { href: "/students", label: "Students", icon: UsersIcon },
] as const

/** WhatsApp is a group with two pages under it. */
const WHATSAPP = [
  { href: "/messages/students", label: "Admitted students", icon: GraduationCapIcon },
  { href: "/messages/leads", label: "Leads from file", icon: FileSpreadsheetIcon },
] as const

export function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname()
  const inWhatsApp = pathname.startsWith("/messages")

  return (
    <nav aria-label="Main" className="grid gap-1">
      {NAV.map(({ href, label, icon: Icon, ...item }) => {
        const active = pathname === href
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "group flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors",
              active
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            <Icon className="size-4 shrink-0" />
            <span className="flex-1">{label}</span>
            {"shortcut" in item && (
              <Kbd className={cn("hidden lg:inline-flex", active && "bg-primary-foreground/15 text-primary-foreground")}>
                {item.shortcut}
              </Kbd>
            )}
          </Link>
        )
      })}

      <div className="mt-2 grid gap-0.5" role="group" aria-labelledby="nav-whatsapp">
        <p
          id="nav-whatsapp"
          className={cn(
            "flex h-9 items-center gap-3 px-3 text-sm font-medium",
            inWhatsApp ? "text-foreground" : "text-muted-foreground"
          )}
        >
          <MessageCircleIcon className={cn("size-4 shrink-0", inWhatsApp && "text-[#25D366]")} />
          WhatsApp
        </p>
        <div className="ml-5 grid gap-0.5 border-l pl-2">
          {WHATSAPP.map(({ href, label, icon: Icon }) => {
            const active = pathname === href
            return (
              <Link
                key={href}
                href={href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <Icon className="size-4 shrink-0" />
                {label}
              </Link>
            )
          })}
        </div>
      </div>
    </nav>
  )
}

/** Press "N" anywhere (outside a text field) to open the Add student page. */
export function AddStudentShortcut() {
  const router = useRouter()
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return
      if (e.key === "n" || e.key === "N") {
        e.preventDefault()
        router.push("/students/new")
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [router])
  return null
}

/** Phone/tablet: the sidebar slides in from the left. */
export function MobileNav({ brand, footer }: { brand: React.ReactNode; footer: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Open menu">
          <MenuIcon />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-72 gap-0 p-0">
        <SheetHeader className="border-b p-4">
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <SheetDescription className="sr-only">Go to a section of the dashboard</SheetDescription>
          {brand}
        </SheetHeader>
        <div className="flex flex-1 flex-col p-3">
          <SidebarNav onNavigate={() => setOpen(false)} />
          <div className="mt-auto border-t pt-3">{footer}</div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
