import type { AppState } from '@/store/types'
import type { RecentRowFacts } from '../../../../shared/recent/recent-grouping'
import {
  LOCAL_EXECUTION_HOST_ID,
  type ExecutionHostId
} from '../../../../shared/execution-host/execution-host'
import type { Tab } from '../../../../shared/workspace-layout/tab-groups/tab-types'
import type { WorkspaceTabContentType } from '@/lib/workspace/search/tabs/workspace-tab-search-types'

const RECENT_LIMIT = 60

export type DesktopRecentItem = {
  key: string
  tab: Tab
  contentType: WorkspaceTabContentType
  title: string
  /** The workspace the tab belongs to. */
  workspace: string
  hostId: ExecutionHostId
  repo: string | null
  isBot: boolean
  at: number
}

export const desktopRecentFacts = (item: DesktopRecentItem): RecentRowFacts => item

function tabTitle(tab: Tab): string {
  return tab.customLabel || tab.aiVaultTitle?.title || tab.generatedLabel || tab.label
}

/** Every workspace's tabs, most recently focused first: what the desktop's Recent lists. */
export function buildDesktopRecentItems(
  state: Pick<AppState, 'unifiedTabsByWorktree' | 'repos' | 'getKnownWorktreeById'>,
  /** The bot or group whose home this workspace is, by name. */
  botNameOf: (worktreeId: string) => string | null = () => null
): DesktopRecentItem[] {
  const repoNames = new Map(state.repos.map((repo) => [repo.id, repo.displayName]))
  const items: DesktopRecentItem[] = []
  for (const [worktreeId, tabs] of Object.entries(state.unifiedTabsByWorktree)) {
    for (const tab of tabs ?? []) {
      // Browser and simulator tabs reopen through their own panes, not the tab switcher.
      if (tab.contentType === 'browser' || tab.contentType === 'simulator') {
        continue
      }
      const worktree = state.getKnownWorktreeById(worktreeId, tab.executionHostId)
      if (!worktree) {
        continue
      }
      const homeOf = botNameOf(worktreeId)
      const isBot = tab.contentType === 'room' || homeOf !== null || Boolean(worktree.botOwner)
      items.push({
        key: `${worktreeId}\n${tab.id}`,
        tab,
        contentType: tab.contentType,
        // A bot's home chat reads as the bot, as on the phone; the tab's title goes under it.
        title: homeOf ?? tabTitle(tab),
        workspace: homeOf ? tabTitle(tab) : worktree.displayName,
        hostId: tab.executionHostId ?? worktree.hostId ?? LOCAL_EXECUTION_HOST_ID,
        repo: repoNames.get(worktree.repoId) ?? null,
        isBot,
        at: tab.lastFocusedAt ?? tab.createdAt
      })
    }
  }
  return items.sort((a, b) => b.at - a.at).slice(0, RECENT_LIMIT)
}
