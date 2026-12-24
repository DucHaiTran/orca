import { lstat, readdir } from 'node:fs/promises'
import { join } from 'node:path'

const MAX_ENTRIES = 20_000
const STATS_AT_ONCE = 32

/** The regular files under a folder, links not followed; null when unreadable or past the walk's bound. */
export async function measureFolderFiles(
  root: string,
  skip: ReadonlySet<string>,
  maxEntries = MAX_ENTRIES
): Promise<{ count: number; bytes: number } | null> {
  const folders = [root]
  let seen = 0
  let count = 0
  let bytes = 0
  try {
    for (let folder = folders.pop(); folder !== undefined; folder = folders.pop()) {
      const files: string[] = []
      for (const entry of await readdir(folder, { withFileTypes: true })) {
        seen += 1
        if (seen > maxEntries) {
          return null
        }
        const path = join(folder, entry.name)
        if (entry.isDirectory()) {
          folders.push(path)
        } else if (entry.isFile() && !skip.has(path)) {
          files.push(path)
        }
      }
      for (let index = 0; index < files.length; index += STATS_AT_ONCE) {
        const stats = await Promise.all(
          files.slice(index, index + STATS_AT_ONCE).map((path) => lstat(path))
        )
        count += stats.length
        bytes += stats.reduce((sum, { size }) => sum + size, 0)
      }
    }
    return { count, bytes }
  } catch (error) {
    console.warn('[bots] could not measure a bot home:', error)
    return null
  }
}
