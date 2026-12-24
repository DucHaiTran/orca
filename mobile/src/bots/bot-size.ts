import { chatPaneKey } from '../../../src/shared/agent-session/view/chat-pane-address'
import { LOCAL_EXECUTION_HOST_ID } from '../../../src/shared/execution-host/execution-host'
import type { SizeTarget } from '../session-sizes/session-size-store'
import { botSizeTarget, sessionSizeTarget } from '../session-sizes/size-targets'
import { useSizeText } from '../session-sizes/use-session-size'
import { botHomeWorktreeId, type HostBot } from './host-bots-read'
import type { Worktree } from '../worktree/workspace-list/workspace-list-types'

/** A bot's own size target from its `hostBotsKey`; null for a server's bot. */
export function botHomeSizeTarget(
  hostKey: string,
  bot: Pick<HostBot, 'folderWorkspaceId'>,
  path: string | null | undefined
): SizeTarget | null {
  const [hostId, executionHost = LOCAL_EXECUTION_HOST_ID] = hostKey.split('\n')
  return botSizeTarget(
    hostId,
    botHomeWorktreeId(bot),
    path,
    executionHost !== LOCAL_EXECUTION_HOST_ID
  )
}

/** A bot chat's size target from its `hostBotsKey`; null for a server's bot. */
export function botChatSizeTarget(hostKey: string, chatId: string): SizeTarget | null {
  const [hostId, executionHost = LOCAL_EXECUTION_HOST_ID] = hostKey.split('\n')
  return executionHost === LOCAL_EXECUTION_HOST_ID
    ? sessionSizeTarget(hostId, chatPaneKey(chatId))
    : null
}

/** A bot row's size, read again as any of its chats takes a turn; '' for a server's bot. */
export function useBotRowSize(
  hostId: string | null,
  home: Pick<Worktree, 'worktreeId' | 'path' | 'agents'>,
  onServer: boolean
): string {
  const turn = Math.max(0, ...(home.agents ?? []).map((agent) => agent.stateStartedAt))
  return useSizeText(botSizeTarget(hostId, home.worktreeId, home.path, onServer), turn)
}
