import type { Student, StudentInput } from "@/lib/student"

export type StudentPatch = Partial<StudentInput> | ((current: Student) => Partial<StudentInput>)

export interface StudentStore {
  /** "sheets" when connected to Google Sheets, "local" for the offline demo file. */
  mode: "sheets" | "local"
  sheetUrl: string | null
  list(): Promise<Student[]>
  create(input: StudentInput): Promise<Student>
  /** Pass a function when the change depends on what is saved now. */
  update(id: string, patch: StudentPatch): Promise<Student>
  remove(id: string): Promise<void>
  /** Deletes several students at once; ids that no longer exist are ignored. Returns how many were deleted. */
  removeMany(ids: string[]): Promise<number>
}
