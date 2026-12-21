import type { RpcClient } from '../../../transport/rpc/rpc-client-contract'
import { createMobileStructuredAgentSession } from '../../../session/native-chat/agent-session/mobile-structured-agent-session-launch'
import { CODE_MODE_OPTION_ID } from '../../../../../src/shared/agent-session/options/code-mode/agent-session-code-mode'
import {
  launchedSelection,
  withLaunchReply,
  withoutUnansweredLaunch,
  type PendingSessionSelection
} from '../../../session/tabs/pending-session-selection'
import { terminalCreateCopy } from './mobile-session-terminal-create-copy'

/**
 * A Claude chat in code mode. The mode is fixed by the chat's first options, so this skips
 * agent.launch and asks for the chat itself. Null when created, else the line to show.
 */
export async function createCodeModeChat(
  client: RpcClient,
  worktreeId: string,
  lock: string,
  pending: { current: PendingSessionSelection | null }
): Promise<string | null> {
  pending.current = launchedSelection(lock, {}, null)
  const structured = await createMobileStructuredAgentSession(client, worktreeId, 'claude', {
    [CODE_MODE_OPTION_ID]: 'true'
  })
  if (structured.kind === 'created') {
    pending.current = withLaunchReply(pending.current, lock, { sessionId: structured.sessionId })
    return null
  }
  pending.current = withoutUnansweredLaunch(pending.current, lock)
  return structured.kind === 'unsupported'
    ? terminalCreateCopy.codeModeUnavailable()
    : structured.message
}
