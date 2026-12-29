import "server-only"

import { promises as fs } from "node:fs"
import path from "node:path"

import type { Student } from "@/lib/student"
import type { StudentStore } from "./types"

/**
 * Fallback storage used only until Google Sheets is connected.
 * Saves to .data/students.json in the project folder so you can try the dashboard right away.
 */
const FILE = path.join(process.cwd(), ".data", "students.json")

async function read(): Promise<Student[]> {
  try {
    const list = JSON.parse(await fs.readFile(FILE, "utf8")) as Student[]
    // Students saved before "remarks", "total" and "paid" existed
    return list.map((s) => ({ ...s, remarks: s.remarks ?? "", total: s.total ?? 0, paid: s.paid ?? 0 }))
  } catch {
    return []
  }
}

async function write(students: Student[]) {
  await fs.mkdir(path.dirname(FILE), { recursive: true })
  await fs.writeFile(FILE, JSON.stringify(students, null, 2))
}

export function createLocalStore(): StudentStore {
  return {
    mode: "local",
    sheetUrl: null,

    list: read,

    async create(input) {
      const now = new Date().toISOString()
      const student: Student = { id: crypto.randomUUID(), ...input, createdAt: now, updatedAt: now }
      await write([...(await read()), student])
      return student
    },

    async update(id, patch) {
      const all = await read()
      const i = all.findIndex((s) => s.id === id)
      if (i === -1) throw new Error("Student not found")
      all[i] = { ...all[i], ...(typeof patch === "function" ? patch(all[i]) : patch), id, updatedAt: new Date().toISOString() }
      await write(all)
      return all[i]
    },

    async remove(id) {
      await write((await read()).filter((s) => s.id !== id))
    },

    async removeMany(ids) {
      const drop = new Set(ids)
      const all = await read()
      const kept = all.filter((s) => !drop.has(s.id))
      await write(kept)
      return all.length - kept.length
    },
  }
}
