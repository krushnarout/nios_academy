import type { Student, StudentInput } from "@/lib/student"

export interface StudentStore {
  /** "sheets" when connected to Google Sheets, "local" for the offline demo file. */
  mode: "sheets" | "local"
  sheetUrl: string | null
  list(): Promise<Student[]>
  create(input: StudentInput): Promise<Student>
  update(id: string, patch: Partial<StudentInput>): Promise<Student>
  remove(id: string): Promise<void>
  /** Deletes several students at once; ids that no longer exist are ignored. Returns how many were deleted. */
  removeMany(ids: string[]): Promise<number>
}
