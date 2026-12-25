import { useSyncExternalStore } from 'react'
import { hostColorHash } from '../../../../src/shared/host-colors/host-color-palette'
import type { AgentDotState } from '../../worktree/agent-lineage/agent-row-display'
import type { RecentSessionState } from './recent-open-panes'
import { recentPinKey } from './recent-pins'
import type { RecentScreen } from './recent-screen-rows'

/** A bot's picture as its computer lists it now. */
export type RecentBotLook = { avatar: string | null; color?: string; outfit?: string }

/** What a Recent row shows beside its name; each part absent while unknown. */
export type RecentRowStatus = {
  /** Its session: running, at rest or waiting on you. */
  state?: AgentDotState
  /** Its bot has items waiting for you, which is apart from what its session is doing. */
  needsYou?: true
  look?: RecentBotLook
  /** Whether its session is still open; absent while its computer does not prove it. */
  session?: RecentSessionState
  /** Where the session runs, as workspace and pane, when that is not the row's own. */
  runsIn?: [targetId: string, paneKey: string]
}

/** Rows' status by `recentStatusKey`, which the app reads for a page: a page reaches only its own computer. */
export type RelayedStatuses = Readonly<Record<string, RecentRowStatus>>

const NONE: RelayedStatuses = {}
// The app renews what it relays more often than this while the page asks.
const RELAYED_FRESH_MS = 60_000
let relayed: { at: number; rows: RelayedStatuses } = { at: 0, rows: NONE }
const listeners = new Set<() => void>()

/** Short, since a page is handed at most 16K for the whole value. */
export function recentStatusKey(entry: RecentScreen): string {
  return hostColorHash(recentPinKey(entry)).toString(36)
}

export function adoptRelayedStatuses(next: { at: number; rows: RelayedStatuses }): void {
  if (JSON.stringify(next) !== JSON.stringify(relayed)) {
    relayed = next
    for (const listener of listeners) {
      listener()
    }
  }
}

/** What the app relayed for a row; only its look once that is no longer current. */
export function relayedStatusOf(entry: RecentScreen): RecentRowStatus {
  const { look, ...live } = relayed.rows[recentStatusKey(entry)] ?? {}
  return { ...(look ? { look } : {}), ...(Date.now() - relayed.at < RELAYED_FRESH_MS ? live : {}) }
}

/** Redraws as the app relays more. */
export function useRelayedStatuses(): object {
  const read = () => relayed
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    read,
    read
  )
}
