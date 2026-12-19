import { useSyncExternalStore } from 'react'

// Same defaults as the phone's Git Graph: local work first, worktree badges on.
const STORAGE_KEY = 'orca:gitGraphViewOptions'

export type GitGraphViewOptions = { showRemotes: boolean; showWorktrees: boolean }

const DEFAULTS: GitGraphViewOptions = { showRemotes: false, showWorktrees: true }

function parse(raw: string | null): GitGraphViewOptions {
  try {
    const value = raw ? (JSON.parse(raw) as Record<string, unknown>) : {}
    return {
      showRemotes:
        typeof value.showRemotes === 'boolean' ? value.showRemotes : DEFAULTS.showRemotes,
      showWorktrees:
        typeof value.showWorktrees === 'boolean' ? value.showWorktrees : DEFAULTS.showWorktrees
    }
  } catch {
    return DEFAULTS
  }
}

function readStored(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

let options: GitGraphViewOptions | undefined
const listeners = new Set<() => void>()

const read = (): GitGraphViewOptions => (options ??= parse(readStored()))

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function setGitGraphViewOptions(patch: Partial<GitGraphViewOptions>): void {
  options = { ...read(), ...patch }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(options))
  } catch {
    /* The choice still holds for this window. */
  }
  for (const listener of listeners) {
    listener()
  }
}

export function useGitGraphViewOptions(): GitGraphViewOptions {
  return useSyncExternalStore(subscribe, read, read)
}
