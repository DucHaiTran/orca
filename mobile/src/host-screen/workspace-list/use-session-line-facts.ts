import { useEffect, useMemo, useState } from 'react'
import { chatPaneKeySessionId } from '../../../../src/shared/agent-session/view/chat-pane-address'
import { isAiVaultAgent } from '../../../../src/shared/ai-vault/contracts/ai-vault-types'
import {
  AI_VAULT_SESSION_TITLE_REQUEST_MAX_COUNT,
  isAiVaultTitleAgent,
  type AiVaultSessionTitleRequest
} from '../../../../src/shared/ai-vault/contracts/ai-vault-session-title'
import type { RuntimeRpcResponse } from '../../../../src/shared/remote-runtime/rpc/runtime-rpc-envelope'
import { noteSize } from '../../session-sizes/session-size-store'
import { sessionDetailsRead } from '../../session/details/mobile-session-sheet-reads'
import type { ConnectionState } from '../../transport/connection/connection-state'
import type { RpcClient } from '../../transport/rpc/rpc-client-contract'
import type { Worktree } from '../../worktree/workspace-list/workspace-list-types'
import { paneProviderSession } from '../../session-sizes/pane-provider-sessions'
import type { WorkspaceTerminalTabs } from './use-workspace-terminal-tabs'

/** What Agent history knows of an open session line: its title, Claude's code mode, its transcript's size and last move. */
export type SessionLineFacts = {
  title?: string
  /** The agent's own session id. */
  sessionId?: string
  codeMode?: true
  sizeBytes?: number
  lastActivityAt?: number
}
export type SessionLineFactsByPane = ReadonlyMap<string, SessionLineFacts>

type SessionRef = {
  /** When the turn it was read in began; a new turn grows the transcript. */
  turn: number
  agent: string
  sessionId: string
  transcriptPath?: string
  codeMode?: true
  sizeBytes?: number
  lastActivityAt?: number
}

// Kept across list reads: a chat's own session id never changes, and each read costs the host a lookup.
const refByPane = new Map<string, SessionRef>()
const EMPTY: SessionLineFactsByPane = new Map()

async function readRef(
  client: RpcClient,
  hostId: string | undefined,
  paneKey: string,
  turn: number,
  fresh: boolean
): Promise<SessionRef | null> {
  const known = refByPane.get(paneKey)
  if (known && known.turn === turn && !fresh) {
    return known
  }
  const chatSessionId = chatPaneKeySessionId(paneKey)
  const provider = chatSessionId ? undefined : paneProviderSession(paneKey)
  const args = chatSessionId
    ? { chatSessionId }
    : provider && isAiVaultAgent(provider.agent)
      ? {
          agent: provider.agent,
          sessionId: provider.id,
          ...(provider.transcriptPath ? { transcriptPath: provider.transcriptPath } : {})
        }
      : null
  if (!args) {
    return known ?? null
  }
  const details = await sessionDetailsRead
    .request(client, args)
    .then(sessionDetailsRead.interpret)
    .catch(() => null)
  const agent = details?.agent ?? provider?.agent
  const sessionId = details?.sessionId ?? provider?.id
  if (!agent || !sessionId) {
    return known ?? null
  }
  const ref: SessionRef = {
    turn,
    agent,
    sessionId,
    ...(provider?.transcriptPath ? { transcriptPath: provider.transcriptPath } : {}),
    ...(details?.codeMode === true ? { codeMode: true as const } : {}),
    ...(details?.sizeBytes != null ? { sizeBytes: details.sizeBytes } : {}),
    ...(details?.lastActivityAt != null ? { lastActivityAt: details.lastActivityAt } : {})
  }
  refByPane.set(paneKey, ref)
  if (hostId && details) {
    noteSize(
      { kind: 'session', hostId, paneKey },
      {
        sessionId,
        ...(details.sizeBytes ? { sizeBytes: details.sizeBytes } : {}),
        turn,
        readAt: Date.now()
      }
    )
  }
  return ref
}

async function readTitles(
  client: RpcClient,
  requests: readonly AiVaultSessionTitleRequest[]
): Promise<Map<string, string>> {
  const titles = new Map<string, string>()
  for (let start = 0; start < requests.length; start += AI_VAULT_SESSION_TITLE_REQUEST_MAX_COUNT) {
    const chunk = requests.slice(start, start + AI_VAULT_SESSION_TITLE_REQUEST_MAX_COUNT)
    const response = (await client
      .sendRequest('aiVault.resolveSessionTitles', { requests: chunk })
      .catch(() => null)) as RuntimeRpcResponse<unknown> | null
    const listed = response?.ok === true ? (response.result as { titles?: unknown })?.titles : null
    for (const row of Array.isArray(listed) ? listed : []) {
      const r = row as { agent?: unknown; sessionId?: unknown; title?: unknown }
      if (typeof r.sessionId === 'string' && typeof r.title === 'string' && r.title.trim()) {
        titles.set(`${String(r.agent)}\0${r.sessionId}`, r.title.trim())
      }
    }
  }
  return titles
}

/**
 * Agent history's title and the transcript's code mode for each open agent line, reread as the
 * agents' turns move and on a manual refresh; lines keep their own names until it answers.
 */
export function useSessionLineFacts({
  hostId,
  client,
  connState,
  worktrees,
  terminalTabs,
  reloadNonce
}: {
  hostId: string | undefined
  client: RpcClient | null
  connState: ConnectionState
  worktrees: readonly Worktree[]
  terminalTabs: WorkspaceTerminalTabs
  reloadNonce: number
}): SessionLineFactsByPane {
  const panes = useMemo(
    () =>
      worktrees.flatMap((row) =>
        (row.agents ?? [])
          .filter((agent) => agent.parentPaneKey === null)
          .map((agent) => ({ paneKey: agent.paneKey, turn: agent.stateStartedAt }))
      ),
    [worktrees]
  )
  const key = panes.map((pane) => `${pane.paneKey}@${pane.turn}`).join('|')
  const [facts, setFacts] = useState<SessionLineFactsByPane>(EMPTY)
  const [lastNonce, setLastNonce] = useState(reloadNonce)
  useEffect(() => {
    if (!client || connState !== 'connected' || panes.length === 0) {
      return
    }
    let live = true
    const fresh = reloadNonce !== lastNonce
    // Let a burst of row updates settle before asking the host.
    const timer = setTimeout(() => {
      void (async () => {
        const refs = new Map<string, SessionRef>()
        for (const { paneKey, turn } of panes) {
          const ref = await readRef(client, hostId, paneKey, turn, fresh)
          if (!live) {
            return
          }
          if (ref) {
            refs.set(paneKey, ref)
          }
        }
        const requests = [...refs.values()].flatMap((ref): AiVaultSessionTitleRequest[] =>
          isAiVaultTitleAgent(ref.agent)
            ? [
                {
                  agent: ref.agent,
                  sessionId: ref.sessionId,
                  ...(ref.transcriptPath ? { transcriptPath: ref.transcriptPath } : {})
                }
              ]
            : []
        )
        const titles = requests.length > 0 ? await readTitles(client, requests) : new Map()
        if (!live) {
          return
        }
        const next = new Map<string, SessionLineFacts>()
        for (const [paneKey, ref] of refs) {
          const title = titles.get(`${ref.agent}\0${ref.sessionId}`)
          const { codeMode, sizeBytes, lastActivityAt } = ref
          next.set(paneKey, {
            sessionId: ref.sessionId,
            ...(title ? { title } : {}),
            ...(codeMode ? { codeMode } : {}),
            ...(sizeBytes !== undefined ? { sizeBytes } : {}),
            ...(lastActivityAt !== undefined ? { lastActivityAt } : {})
          })
        }
        setFacts(next)
        setLastNonce(reloadNonce)
      })()
    }, 400)
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [client, hostId, connState, key, terminalTabs, reloadNonce])
  return facts
}
