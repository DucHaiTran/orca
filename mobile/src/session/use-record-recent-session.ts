import { useEffect } from 'react'
import { chatPaneKey } from '../../../src/shared/agent-session/view/chat-pane-address'
import { makePaneKey } from '../../../src/shared/workspace-layout/stable-pane-id'
import type { SheetBot } from '../bots/bot-sheet-operations'
import { forgetRecentScreensOf, recordRecentScreen } from '../navigation/recent/recent-screens'
import type { MobileSessionTab } from './tabs/mobile-session-tabs'

function recentPaneKey(tab: MobileSessionTab | undefined): string | undefined {
  if (tab?.type === 'agent-session' && tab.sessionId) {
    return chatPaneKey(tab.sessionId)
  }
  if (tab?.type === 'terminal' && tab.leafId) {
    try {
      return makePaneKey(tab.parentTabId ?? tab.id, tab.leafId)
    } catch {
      return undefined
    }
  }
  return undefined
}

/** Notes the session screen in Recent: the bot it chats with, else the agent or terminal tab shown. */
export function useRecordRecentSession({
  hostId,
  worktreeId,
  tab,
  tabTitle,
  workspaceName,
  bot,
  path,
  executionHost
}: {
  hostId: string
  worktreeId: string
  tab: MobileSessionTab | undefined
  tabTitle: string | undefined
  /** The workspace's own name; empty until the host's list names it. */
  workspaceName: string
  bot: SheetBot | null
  path: string | null | undefined
  executionHost: string | undefined
}): void {
  const paneKey = recentPaneKey(tab)
  const codeMode =
    tab?.type === 'agent-session'
      ? tab.codeMode === true
      : tab?.type === 'terminal' && tab.agentStatus?.codeMode === true
  useEffect(() => {
    if (!hostId || !worktreeId) {
      return
    }
    const common = {
      hostId,
      targetId: worktreeId,
      ...(path ? { path } : {}),
      ...(executionHost ? { executionHost } : {})
    }
    if (bot) {
      // One row per bot: its tabs, read before the bot was known, fold into it.
      forgetRecentScreensOf(hostId, worktreeId, 'bot')
      recordRecentScreen({
        ...common,
        kind: 'bot',
        title: bot.name,
        ...(tabTitle ? { subtitle: tabTitle } : {}),
        botId: bot.id,
        ...(bot.avatar ? { botAvatar: bot.avatar } : {})
      })
      return
    }
    // Only a tab Recent can reopen exactly; a row with no tab opened whichever was active.
    if (!tab || !paneKey || !tabTitle) {
      return
    }
    const agent =
      tab.type === 'agent-session' ||
      (tab.type === 'terminal' && Boolean(tab.launchAgent || tab.agentStatus))
    const agentType =
      tab.type === 'agent-session'
        ? tab.agent
        : tab.type === 'terminal'
          ? (tab.agentStatus?.agentType ?? tab.launchAgent ?? undefined)
          : undefined
    recordRecentScreen({
      ...common,
      kind: agent ? 'agent' : 'terminal',
      title: tabTitle,
      ...(workspaceName ? { subtitle: workspaceName } : {}),
      paneKey,
      ...(agentType ? { agentType } : {}),
      ...(codeMode ? { codeMode: true as const } : {})
    })
  }, [hostId, worktreeId, paneKey, tabTitle, bot?.id, workspaceName, codeMode])
}
