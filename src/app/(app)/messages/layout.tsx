import { MessagesProvider } from "@/components/dashboard/messages-state"

/** Both WhatsApp pages share this, so imported leads and the message survive switching between them. */
export default function MessagesLayout({ children }: LayoutProps<"/messages">) {
  return <MessagesProvider>{children}</MessagesProvider>
}
