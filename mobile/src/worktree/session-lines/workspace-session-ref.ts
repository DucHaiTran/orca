import { chatPaneKeySessionId } from '../../../../src/shared/agent-session/view/chat-pane-address'
import type { Worktree } from '../workspace-list/workspace-list-types'

/** One open session line under a workspace row: an agent with its logo or a plain terminal. */
export type WorkspaceSessionRef = {
  kind: 'agent' | 'terminal'
  paneKey: string
  title: string
  agentType?: string | null
  orcaSessionId?: string
}

export type WorkspaceSessionAction = 'menu' | 'close'

export type OnWorkspaceSessionAction = (
  item: Worktree,
  session: WorkspaceSessionRef,
  action: WorkspaceSessionAction
) => void

/** The id a user pastes elsewhere: a chat's conversation, the host's Orca session, else the pane. */
export function workspaceSessionId(session: WorkspaceSessionRef): string {
  return chatPaneKeySessionId(session.paneKey) ?? session.orcaSessionId ?? session.paneKey
}
