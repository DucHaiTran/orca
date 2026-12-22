import { lstat, opendir, stat } from 'node:fs/promises'
import { dirname } from 'node:path'
import type { MissingWorkspaceFolder } from '../../../shared/worktree/types'

/** `unreachable`: gone from sight, but its drive may only be unmounted, so nothing may call it deleted. */
export type FolderPresence = 'present' | 'missing' | 'unreachable'

const MOUNT_FOLDER = /^\/(?:$|(?:mnt|Volumes)(?:\/[^/]+)?$|(?:media|run\/media)(?:\/[^/]+){0,2}$)/
// Making a folder and its first child takes well under this.
const EVER_USED_MS = 1000

function isAbsent(error: unknown): boolean {
  const code = (error as NodeJS.ErrnoException | null)?.code
  return code === 'ENOENT' || code === 'ENOTDIR'
}

async function isMounted(path: string): Promise<boolean> {
  const [own, parent] = await Promise.all([stat(path), stat(dirname(path))])
  return own.dev !== parent.dev
}

/** An unmounted drive leaves its mount folder behind, never written to, or takes that away too. */
async function mayHoldUnmountedDrive(path: string): Promise<boolean> {
  if (process.platform !== 'win32' && MOUNT_FOLDER.test(path)) {
    return path === '/' || !(await isMounted(path))
  }
  const folder = await opendir(path)
  try {
    if ((await folder.read()) !== null) {
      return false
    }
  } finally {
    await folder.close()
  }
  const { mtimeMs, birthtimeMs } = await stat(path)
  return !(mtimeMs - birthtimeMs > EVER_USED_MS)
}

async function probe(path: string): Promise<FolderPresence> {
  try {
    await stat(path)
    return 'present'
  } catch (error) {
    if (!isAbsent(error)) {
      return 'unreachable'
    }
  }
  try {
    // A link that is still there points at something that is not.
    await lstat(path)
    return 'unreachable'
  } catch (error) {
    if (!isAbsent(error)) {
      return 'unreachable'
    }
  }
  try {
    for (let parent = dirname(path); ; parent = dirname(parent)) {
      const entry = await stat(parent).catch((error: unknown) => {
        if (isAbsent(error)) {
          return null
        }
        throw error
      })
      if (entry) {
        return entry.isDirectory() && (await mayHoldUnmountedDrive(parent))
          ? 'unreachable'
          : 'missing'
      }
      if (parent === dirname(parent)) {
        return 'unreachable'
      }
    }
  } catch {
    return 'unreachable'
  }
}

const inFlight = new Map<string, Promise<FolderPresence>>()

/** Local paths only. Joins a probe still waiting on a stuck drive instead of starting another. */
export function readFolderPresence(path: string): Promise<FolderPresence> {
  const running = inFlight.get(path)
  if (running) {
    return running
  }
  const started = probe(path).finally(() => inFlight.delete(path))
  inFlight.set(path, started)
  return started
}

/** Why a checkout's row can't be worked in, or undefined when its folder and its project's are both there. */
export async function readMissingWorkspaceFolder(
  repoPath: string,
  checkoutPath: string
): Promise<MissingWorkspaceFolder | undefined> {
  const [project, checkout] = await Promise.all([
    readFolderPresence(repoPath),
    readFolderPresence(checkoutPath)
  ])
  if (project === 'unreachable' || checkout === 'unreachable') {
    return 'unreachable'
  }
  if (checkout === 'missing') {
    return 'workspace'
  }
  return project === 'missing' ? 'project' : undefined
}
