import { chatPaneKeySessionId } from '../../../../src/shared/agent-session/view/chat-pane-address'
import {
  readRuntimeAiVaultDeleteSessionResponse,
  runtimeAiVaultDeleteSessionParams
} from '../../../../src/shared/ai-vault/contracts/ai-vault-runtime-session-delete'
import {
  isAiVaultAgent,
  type AiVaultAgent
} from '../../../../src/shared/ai-vault/contracts/ai-vault-types'
import { sessionResumeCommandLine } from '../../../../src/shared/ai-vault/resume/session-resume-command-line'
import type { RuntimeRpcResponse } from '../../../../src/shared/remote-runtime/rpc/runtime-rpc-envelope'
import { makePaneKey } from '../../../../src/shared/workspace-layout/stable-pane-id'
import type { RpcClient } from '../../transport/rpc/rpc-client-contract'
import { sessionTabClose } from '../tabs/mobile-session-tab-write-operations'
import { sessionDetailsRead } from '../details/mobile-session-sheet-reads'

/** One session line a menu acts on, wherever it is listed. */
export type SessionMenuTarget = {
  hostId: string
  worktreeId: string
  paneKey: string
  title: string
  kind: 'agent' | 'terminal'
  agentType?: string | null
  /** The bot that owns the session's workspace. */
  botOwnerId?: string
  /** Still open on its computer, so it can be closed. */
  open: boolean
}

type PaneTab = {
  tabId: string
  agent?: string
  providerSessionId?: string
  transcriptPath?: string
}

type RawTab = {
  type?: unknown
  id?: unknown
  parentTabId?: unknown
  leafId?: unknown
  sessionId?: unknown
  agent?: unknown
  agentStatus?: {
    agentType?: unknown
    providerSession?: { id?: unknown; transcriptPath?: unknown } | null
  } | null
}

const text = (value: unknown): string | undefined =>
  typeof value === 'string' && value ? value : undefined

function paneKeyOf(tab: RawTab): string | null {
  const id = text(tab.id)
  const leafId = text(tab.leafId)
  if (!id || !leafId) {
    return null
  }
  try {
    return makePaneKey(text(tab.parentTabId) ?? id, leafId)
  } catch {
    return null
  }
}

/** The tab that shows a pane, read from the host's tab list, with its agent's own session id. */
export async function readSessionPaneTab(
  client: RpcClient,
  paneKey: string
): Promise<PaneTab | null> {
  const response = (await client.sendRequest('session.tabs.listAll')) as RuntimeRpcResponse<unknown>
  if (response.ok !== true) {
    return null
  }
  const snapshots = (response.result as { snapshots?: unknown })?.snapshots
  const chatId = chatPaneKeySessionId(paneKey)
  for (const snapshot of Array.isArray(snapshots) ? snapshots : []) {
    const tabs = (snapshot as { tabs?: unknown })?.tabs
    for (const tab of (Array.isArray(tabs) ? tabs : []) as RawTab[]) {
      const matches = chatId ? text(tab.sessionId) === chatId : paneKeyOf(tab) === paneKey
      const tabId = text(tab.type === 'terminal' ? (tab.parentTabId ?? tab.id) : tab.id)
      if (!matches || !tabId) {
        continue
      }
      const provider = tab.agentStatus?.providerSession
      return {
        tabId,
        ...(text(tab.agentStatus?.agentType) ? { agent: text(tab.agentStatus?.agentType) } : {}),
        ...(text(provider?.id) ? { providerSessionId: text(provider?.id) } : {}),
        ...(text(provider?.transcriptPath)
          ? { transcriptPath: text(provider?.transcriptPath) }
          : {})
      }
    }
  }
  return null
}

export type SessionTranscript = { agent: string; sessionId: string; filePath: string | null }

/** The agent's own session id and transcript: a chat's from its record, a CLI's from its tab. */
export async function resolveSessionTranscript(
  client: RpcClient,
  target: Pick<SessionMenuTarget, 'paneKey' | 'agentType'>
): Promise<SessionTranscript | null> {
  const chatSessionId = chatPaneKeySessionId(target.paneKey)
  let known: { agent: string; sessionId: string; transcriptPath?: string } | null = null
  if (!chatSessionId) {
    const tab = await readSessionPaneTab(client, target.paneKey).catch(() => null)
    const agent = tab?.agent ?? target.agentType ?? undefined
    if (!tab?.providerSessionId || !agent) {
      return null
    }
    known = {
      agent,
      sessionId: tab.providerSessionId,
      ...(tab.transcriptPath ? { transcriptPath: tab.transcriptPath } : {})
    }
  }
  const knownAgent = known?.agent
  const args = chatSessionId
    ? { chatSessionId }
    : known && knownAgent && isAiVaultAgent(knownAgent)
      ? { ...known, agent: knownAgent }
      : null
  const read = args
    ? await sessionDetailsRead
        .request(client, args)
        .then(sessionDetailsRead.interpret)
        .catch(() => null)
    : null
  const agent = read?.agent ?? known?.agent ?? target.agentType ?? null
  const sessionId = read?.sessionId ?? known?.sessionId ?? null
  return agent && sessionId ? { agent, sessionId, filePath: read?.filePath ?? null } : null
}

export async function readSessionResumeCommand(
  client: RpcClient,
  target: Pick<SessionMenuTarget, 'paneKey' | 'agentType'>
): Promise<string | null> {
  const transcript = await resolveSessionTranscript(client, target)
  return transcript ? sessionResumeCommandLine(transcript.agent, transcript.sessionId) : null
}

/** Closes the session's tab on its computer: the agent stops, its history stays. */
export async function closeListedSession(
  client: RpcClient,
  target: Pick<SessionMenuTarget, 'paneKey' | 'worktreeId'>,
  knownTabId?: string | null
): Promise<'closed' | 'not-open' | 'failed'> {
  const tabId =
    knownTabId ?? (await readSessionPaneTab(client, target.paneKey).catch(() => null))?.tabId
  if (!tabId) {
    return 'not-open'
  }
  const response = sessionTabClose.interpret(
    await sessionTabClose.request(client, {
      worktree: `id:${target.worktreeId}`,
      tabId,
      reason: 'user'
    })
  )
  return response.accepted && !response.value.refused ? 'closed' : 'failed'
}

export type DeleteHistoryOutcome = 'deleted' | 'not-found' | 'host-update-required' | 'failed'

/** Deletes the session's transcript through Agent history's own delete, closing it first. */
export async function deleteListedSessionHistory(
  client: RpcClient,
  target: SessionMenuTarget
): Promise<DeleteHistoryOutcome> {
  const tab = target.open
    ? await readSessionPaneTab(client, target.paneKey).catch(() => null)
    : null
  const transcript = await resolveSessionTranscript(client, target)
  if (!transcript || !isAiVaultAgent(transcript.agent)) {
    return 'not-found'
  }
  if (!transcript.filePath) {
    return 'host-update-required'
  }
  // A running agent would write its transcript again.
  if (tab && (await closeListedSession(client, target, tab.tabId)) === 'failed') {
    return 'failed'
  }
  return deleteAgentTranscript(client, {
    agent: transcript.agent,
    sessionId: transcript.sessionId,
    filePath: transcript.filePath
  })
}

export type AgentTranscript = { agent: AiVaultAgent; sessionId?: string; filePath: string }

/** Deletes an agent's own transcript file on its computer, which checks the path itself. */
export async function deleteAgentTranscript(
  client: RpcClient,
  transcript: AgentTranscript
): Promise<DeleteHistoryOutcome> {
  const response = (await client.sendRequest(
    'aiVault.deleteSession',
    runtimeAiVaultDeleteSessionParams(transcript)
  )) as RuntimeRpcResponse<unknown>
  const result = readRuntimeAiVaultDeleteSessionResponse(response, transcript.agent)
  if (result.outcome === 'deleted') {
    return 'deleted'
  }
  return result.outcome === 'rejected' && result.reason === 'host-update-required'
    ? 'host-update-required'
    : 'failed'
}
