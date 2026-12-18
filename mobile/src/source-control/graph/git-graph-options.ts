import { useSyncExternalStore } from 'react'
import {
  persistMirrored,
  readMirroredKeyOrStore,
  subscribeMirroredKey
} from '../../storage/mirrored-storage-keys'

// Per device: one phone can follow remote branches while another keeps the graph to local work.
export const GIT_GRAPH_OPTIONS_STORAGE_KEY = 'orca:gitGraphOptions'

export type GitGraphOptions = { showRemotes: boolean; showWorktrees: boolean }

export const DEFAULT_GIT_GRAPH_OPTIONS: GitGraphOptions = {
  showRemotes: false,
  showWorktrees: true
}

function parse(raw: string | null): GitGraphOptions {
  if (!raw) {
    return DEFAULT_GIT_GRAPH_OPTIONS
  }
  try {
    const value = JSON.parse(raw) as Record<string, unknown>
    return {
      showRemotes:
        typeof value.showRemotes === 'boolean'
          ? value.showRemotes
          : DEFAULT_GIT_GRAPH_OPTIONS.showRemotes,
      showWorktrees:
        typeof value.showWorktrees === 'boolean'
          ? value.showWorktrees
          : DEFAULT_GIT_GRAPH_OPTIONS.showWorktrees
    }
  } catch {
    return DEFAULT_GIT_GRAPH_OPTIONS
  }
}

let options = DEFAULT_GIT_GRAPH_OPTIONS
let revision = 0
let loading: Promise<void> | null = null
const listeners = new Set<() => void>()

function publish(next: GitGraphOptions): void {
  if (next.showRemotes === options.showRemotes && next.showWorktrees === options.showWorktrees) {
    return
  }
  options = next
  for (const listener of listeners) {
    listener()
  }
}

function load(): void {
  const loadRevision = revision
  loading ??= readMirroredKeyOrStore(GIT_GRAPH_OPTIONS_STORAGE_KEY)
    .then((raw) => {
      // A choice made while reading is newer than what storage held.
      if (revision === loadRevision) {
        publish(parse(raw))
      }
    })
    .catch(() => {})
}

subscribeMirroredKey(GIT_GRAPH_OPTIONS_STORAGE_KEY, (raw) => publish(parse(raw)))

function subscribe(listener: () => void): () => void {
  load()
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

const read = (): GitGraphOptions => options

export function setGitGraphOptions(patch: Partial<GitGraphOptions>): void {
  revision += 1
  publish({ ...options, ...patch })
  void persistMirrored(GIT_GRAPH_OPTIONS_STORAGE_KEY, JSON.stringify(options)).catch(
    (error: unknown) => console.warn('Git Graph options could not be saved', error)
  )
}

export function useGitGraphOptions(): GitGraphOptions {
  return useSyncExternalStore(subscribe, read, read)
}
