"use client"

import { createContext, useContext, useState } from "react"

import { templatesFor, type Recipient } from "@/lib/whatsapp"

type Page = "students" | "leads"

type Updater<T> = (next: T | ((prev: T) => T)) => void

type MessagesState = {
  /** Leads read from PDF / Excel files (kept until the page is reloaded) */
  imported: Recipient[]
  setImported: Updater<Recipient[]>
  /** Ticked people, by id, on both WhatsApp pages */
  selected: Set<string>
  setSelected: Updater<Set<string>>
  /** The message being written on each page: a fee reminder for students makes no sense for a lead */
  messages: Record<Page, string>
  setMessage: (page: Page, text: string) => void
  /** People whose WhatsApp chat has been opened for the current message */
  sent: Set<string>
  setSent: Updater<Set<string>>
}

const Ctx = createContext<MessagesState | null>(null)

/**
 * Lives in the /messages layout, so imported leads, ticks and the message being written survive
 * switching between "Admitted students" and "Leads from file" in the sidebar.
 */
export function MessagesProvider({ children }: { children: React.ReactNode }) {
  const [imported, setImported] = useState<Recipient[]>([])
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [messages, setMessages] = useState<Record<Page, string>>(() => ({
    students: templatesFor("students")[0]!.text,
    leads: templatesFor("leads")[0]!.text,
  }))
  const [sent, setSent] = useState<Set<string>>(new Set())

  // A new message starts a new round of sending
  const setMessage = (page: Page, text: string) => {
    setMessages((prev) => ({ ...prev, [page]: text }))
    setSent(new Set())
  }

  return (
    <Ctx.Provider value={{ imported, setImported, selected, setSelected, messages, setMessage, sent, setSent }}>
      {children}
    </Ctx.Provider>
  )
}

export function useMessagesState() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error("useMessagesState must be used inside <MessagesProvider>")
  return ctx
}
