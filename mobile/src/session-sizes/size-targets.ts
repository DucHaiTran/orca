import { chatPaneKeySessionId } from '../../../src/shared/agent-session/view/chat-pane-address'
import type { SizeTarget } from './session-size-store'

/** An agent's session on a paired computer; null on a server, whose sessions the phone can't size. */
export function sessionSizeTarget(
  hostId: string | null | undefined,
  paneKey: string | null | undefined,
  executionHost?: unknown
): SizeTarget | null {
  return hostId && paneKey && !executionHost ? { kind: 'session', hostId, paneKey } : null
}

export function botSizeTarget(
  hostId: string | null | undefined,
  homeWorktreeId: string | null | undefined,
  path?: string | null,
  executionHost?: unknown
): SizeTarget | null {
  return hostId && homeWorktreeId && !executionHost
    ? { kind: 'bot', hostId, homeWorktreeId, ...(path ? { path } : {}) }
    : null
}

/** The id a session's menu shows and copies: the agent's own, else its chat's, known without asking. */
export function shownSessionId(target: SizeTarget, known: string | undefined): string | undefined {
  return (
    known ?? (target.kind === 'session' ? chatPaneKeySessionId(target.paneKey) : null) ?? undefined
  )
}
