import * as z from 'zod'
import type { AiVaultSession } from '../../../src/shared/ai-vault/contracts/ai-vault-types'
import { terminalTabPaneKey } from '../../../src/shared/remote-runtime/session-graph/session-tab-pane-key'
import { salvagingArray } from '../../../src/shared/validation/zod-salvage'
import type { UnvalidatedRpcRequestPort } from '../transport/rpc/unvalidated-rpc-request-port'

/** An open terminal, as the session screen selects it. */
export type RunningHistoryTerminal = {
  worktreeId: string
  resumed: { id: string; terminal: string; parentTabId?: string; leafId?: string }
}

type HistorySession = Pick<AiVaultSession, 'id' | 'agent' | 'sessionId' | 'filePath'>

const READ_TIMEOUT_MS = 5_000
/** A resume typed into a new terminal takes this long at most before its agent can be seen running. */
const STARTING_MS = 15_000

const panesSchema = z.looseObject({ paneKeys: z.array(z.string()) })
const inventorySchema = z.looseObject({
  snapshots: salvagingArray(
    z.looseObject({
      worktree: z.string(),
      tabs: salvagingArray(
        z.looseObject({
          type: z.literal('terminal'),
          id: z.string(),
          terminal: z.string(),
          parentTabId: z.string().optional(),
          leafId: z.string().optional()
        })
      )
    })
  )
})

const startedHere = new Map<string, { paneKey: string; at: number }>()
const startedKey = (hostId: string, session: HistorySession) => `${hostId}\0${session.id}`

/** Remembers the terminal a resume just made, so a second tap goes there before its agent is up. */
export function noteResumedHistorySession(
  hostId: string,
  session: HistorySession,
  resumed: RunningHistoryTerminal['resumed']
): void {
  const paneKey = terminalTabPaneKey(resumed)
  if (paneKey) {
    startedHere.set(startedKey(hostId, session), { paneKey, at: Date.now() })
  }
}

/** The terminal whose agent runs this very session now, in any workspace of the computer. Null where none
 *  is proven to: a leftover shell, an older host or a failed read leaves the session to be resumed. */
export async function findRunningHistoryTerminal(
  client: UnvalidatedRpcRequestPort,
  hostId: string,
  session: HistorySession
): Promise<RunningHistoryTerminal | null> {
  const options = { timeoutMs: READ_TIMEOUT_MS }
  try {
    const started = startedHere.get(startedKey(hostId, session))
    const starting = started && Date.now() - started.at < STARTING_MS ? [started.paneKey] : []
    const running = await client.sendRequest(
      'aiVault.runningPanes',
      { agent: session.agent, sessionId: session.sessionId, transcriptPath: session.filePath },
      options
    )
    const read = running.ok ? panesSchema.safeParse(running.result).data : undefined
    const paneKeys = [...(read?.paneKeys ?? []), ...starting]
    if (paneKeys.length === 0) {
      return null
    }
    const listed = await client.sendRequest('session.tabs.listAll', undefined, options)
    const inventory = listed.ok ? inventorySchema.safeParse(listed.result).data : undefined
    const terminals = new Map(
      (inventory?.snapshots ?? []).flatMap(({ worktree, tabs }) =>
        tabs.map((tab): [string | undefined, RunningHistoryTerminal] => [
          terminalTabPaneKey(tab),
          { worktreeId: worktree, resumed: tab }
        ])
      )
    )
    return paneKeys.flatMap((paneKey) => terminals.get(paneKey) ?? [])[0] ?? null
  } catch {
    return null
  }
}
