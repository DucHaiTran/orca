import {
  RECENT_SCREENS_MORE_STORAGE_KEY,
  RECENT_SCREENS_STORAGE_KEY
} from '../../mobile-web-shell/page-storage/page-storage-keys'
import { persistMirrored, readMirroredKeyOrStore } from '../../storage/mirrored-storage-keys'
import { mergeRecentScreens, parseRecentEntries } from './recent-screen-rows'
import type { RecentScreen } from './recent-screen-rows'
import { splitRecentScreens } from './recent-screens-split'

export type RecentScreensEdit = (held: readonly RecentScreen[]) => readonly RecentScreen[]

type Stored = { newest: string | null; older: string | null }

async function readStored(): Promise<Stored> {
  const [newest, older] = await Promise.all([
    readMirroredKeyOrStore(RECENT_SCREENS_STORAGE_KEY),
    readMirroredKeyOrStore(RECENT_SCREENS_MORE_STORAGE_KEY)
  ])
  return { newest, older }
}

const rowsOf = ({ newest, older }: Stored) =>
  mergeRecentScreens(parseRecentEntries(newest), parseRecentEntries(older))

/** Null when nothing is stored, or a page was not given it. */
export async function readStoredRecentScreens(): Promise<readonly RecentScreen[] | null> {
  const stored = await readStored()
  return stored.newest === null && stored.older === null ? null : rowsOf(stored)
}

// In the one form a read gives, so a list nobody changed is never written again.
const encode = (rows: readonly RecentScreen[]): string =>
  JSON.stringify(parseRecentEntries(JSON.stringify(rows)))

let edits: Promise<unknown> = Promise.resolve()

/** Edits what storage holds now, one edit at a time; resolves with the list saved, or null when it was not. */
export function editStoredRecentScreens(
  edit: RecentScreensEdit
): Promise<readonly RecentScreen[] | null> {
  const result = edits.then(async () => {
    try {
      const stored = await readStored()
      const rows = edit(rowsOf(stored))
      const [newest, older] = splitRecentScreens(rows, parseRecentEntries(stored.older))
      const olderValue = encode(older)
      // First, so a row moving there is never in neither.
      if (olderValue !== (stored.older ?? '[]')) {
        await persistMirrored(RECENT_SCREENS_MORE_STORAGE_KEY, olderValue)
      }
      const newestValue = encode(newest)
      if (newestValue !== (stored.newest ?? '[]')) {
        await persistMirrored(RECENT_SCREENS_STORAGE_KEY, newestValue)
      }
      return rows
    } catch (error) {
      // Storage full, blocked or not given to this page: the list still holds in memory for this session.
      console.warn('Recent could not be saved', error)
      return null
    }
  })
  edits = result
  return result
}
