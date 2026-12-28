import { AppSidebar, MobileTopBar } from "@/components/app-sidebar"

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="min-h-screen bg-muted/40 dark:bg-background">
      <AppSidebar />
      <div className="lg:pl-64">
        <MobileTopBar />
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>
      </div>
    </div>
  )
}
