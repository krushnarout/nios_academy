"use client"

import { useActionState, useState } from "react"
import { AlertCircleIcon, EyeIcon, EyeOffIcon, Loader2Icon, LogInIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { login, type LoginState } from "./actions"

export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, undefined)
  const [show, setShow] = useState(false)

  return (
    <form action={action} className="grid gap-4">
      {/* Lets password managers save the password under a sensible name */}
      <input type="hidden" name="username" value="admin" autoComplete="username" readOnly />

      <div className="grid gap-1.5">
        <Label htmlFor="password">Password</Label>
        <div className="relative">
          <Input
            id="password"
            name="password"
            type={show ? "text" : "password"}
            autoComplete="current-password"
            autoFocus
            required
            placeholder="Enter staff password"
            className="h-10 pr-10"
            aria-invalid={!!state?.error}
            aria-describedby={state?.error ? "login-error" : undefined}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="absolute top-1/2 right-1 size-8 -translate-y-1/2 text-muted-foreground"
            onClick={() => setShow((s) => !s)}
            aria-label={show ? "Hide password" : "Show password"}
          >
            {show ? <EyeOffIcon /> : <EyeIcon />}
          </Button>
        </div>
      </div>

      {state?.error && (
        <p
          id="login-error"
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          <AlertCircleIcon className="mt-0.5 size-4 shrink-0" />
          {state.error}
        </p>
      )}

      <Button type="submit" size="lg" disabled={pending} className="w-full">
        {pending ? <Loader2Icon className="animate-spin" /> : <LogInIcon />}
        {pending ? "Checking…" : "Log in"}
      </Button>
    </form>
  )
}
