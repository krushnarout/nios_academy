import "server-only"

import { createLocalStore } from "./local"
import { createSheetsStore, readSheetsEnv } from "./sheets"
import type { StudentStore } from "./types"

let store: StudentStore | null = null

/** Google Sheets when the env vars are set, otherwise the local demo file. */
export function getStore(): StudentStore {
  if (!store) {
    const env = readSheetsEnv()
    store = env ? createSheetsStore(env) : createLocalStore()
  }
  return store
}

export type { StudentStore }
