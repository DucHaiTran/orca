import { useSyncExternalStore } from 'react'
import type { RuntimeWorktreeAgentRow } from '../../../../src/shared/worktree/catalog/runtime-worktree-contracts'

/** A session open on a host right now, as the last workspace list read saw it. */
export type RecentLiveSession = {
  kind: 'agent' | 'terminal'
  hostId: string
  targetId: string
  paneKey: string
  title: string
  workspace: string
  path?: string
  agent?: RuntimeWorktreeAgentRow
  executionHost?: string
  /** The bot that owns the session's workspace. */
  botOwnerId?: string
  at: number
}

const EMPTY: readonly RecentLiveSession[] = []
const byHost = new Map<string, readonly RecentLiveSession[]>()
let snapshot: readonly RecentLiveSession[] = EMPTY
const listeners = new Set<() => void>()

/** Replaces one host's open sessions; the workspace list publishes each read. */
export function publishRecentLiveSessions(
  hostId: string,
  sessions: readonly RecentLiveSession[]
): void {
  byHost.set(hostId, sessions)
  snapshot = [...byHost.values()].flat()
  for (const listener of listeners) {
    listener()
  }
}

/** Whether this app or page has read the host's open sessions, so one missing from them is closed. */
export function knowsRecentLiveSessions(hostId: string): boolean {
  return byHost.has(hostId)
}

export function useRecentLiveSessions(): readonly RecentLiveSession[] {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => snapshot,
    () => EMPTY
  )
}
