import { cn } from "@/lib/utils"

export function Kbd({ className, ...props }: React.ComponentProps<"kbd">) {
  return (
    <kbd
      className={cn(
        "pointer-events-none hidden h-5 min-w-5 items-center justify-center rounded border-0 bg-muted px-1 font-mono text-[11px] font-medium text-muted-foreground sm:inline-flex",
        className
      )}
      {...props}
    />
  )
}

/** True when a keyboard event comes from a text field or an open dialog (so shortcuts shouldn't fire). */
export function isTyping(target: EventTarget | null) {
  return target instanceof Element && !!target.closest("input, textarea, select, [contenteditable], [role=dialog], [role=alertdialog]")
}
