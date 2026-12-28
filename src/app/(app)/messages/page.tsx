import { redirect } from "next/navigation"

/** /messages opens the first WhatsApp page. */
export default function MessagesIndex() {
  redirect("/messages/students")
}
