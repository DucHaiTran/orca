import { hostBotsKey } from '../../bots/host-bots-read'
import { readHostBotNeedsYou, readListedHostBots } from '../../bots/host-bot-store'
import { agentDotState } from '../../worktree/agent-lineage/agent-row-display'
import type { ExecutionHostId } from '../../../../src/shared/execution-host/execution-host'
import { relayedStatusOf, type RecentRowStatus } from './recent-relayed-status'
import type { RecentScreen } from './recent-screen-rows'
import { recentSessionId, runningSessionPane } from './recent-open-panes'
import type { RecentSessionFacts } from './recent-session-merge'
import {
  ownRecentSessionState,
  recentBotResting,
  recentRowAgent,
  type RecentReads
} from './use-recent-agent-reads'

/** A row's status from what this app or page read itself. */
export function readRecentRowStatus(
  reads: RecentReads,
  entry: RecentScreen,
  nowMs: number
): RecentRowStatus {
  const agent = recentRowAgent(reads, entry, nowMs)
  const key = hostBotsKey(entry.hostId, entry.executionHost as ExecutionHostId | undefined)
  const bot =
    entry.kind === 'bot' && entry.botId
      ? readListedHostBots(key).find((listed) => listed.id === entry.botId)
      : undefined
  const session = ownRecentSessionState(reads, entry, nowMs)
  const runsAt = runningSessionPane(entry, recentSessionId(entry, nowMs), nowMs)
  return {
    ...(session ? { session } : {}),
    ...(runsAt && runsAt.paneKey !== entry.paneKey
      ? { runsIn: [runsAt.targetId, runsAt.paneKey] as [string, string] }
      : {}),
    ...(agent
      ? { state: agentDotState(agent, nowMs) }
      : recentBotResting(reads, entry)
        ? { state: 'idle' as const }
        : {}),
    ...(bot && readHostBotNeedsYou(key, bot.id) > 0 ? { needsYou: true as const } : {}),
    ...(bot
      ? {
          look: {
            avatar: bot.avatar ?? null,
            ...(bot.avatarColor ? { color: bot.avatarColor } : {}),
            ...(bot.avatarOutfit ? { outfit: bot.avatarOutfit } : {})
          }
        }
      : {})
  }
}

/** The same, filled in with what the app relayed for computers this page can't read. */
export function recentRowStatus(
  reads: RecentReads,
  entry: RecentScreen,
  nowMs: number
): RecentRowStatus {
  return {
    ...relayedStatusOf(entry),
    ...readRecentRowStatus(reads, entry, nowMs)
  }
}

/** What tells one session's rows apart from another's, and which of its panes to open. */
export function recentSessionFacts(
  reads: RecentReads,
  entry: RecentScreen,
  nowMs: number
): RecentSessionFacts {
  const sessionId = recentSessionId(entry, nowMs)
  const { session, runsIn } = recentRowStatus(reads, entry, nowMs)
  const own = runningSessionPane(entry, sessionId, nowMs)
  return {
    ...(sessionId ? { sessionId } : {}),
    ...(session ? { state: session } : {}),
    ...(own
      ? { runsAt: own }
      : runsIn
        ? { runsAt: { targetId: runsIn[0], paneKey: runsIn[1] } }
        : {})
  }
}
