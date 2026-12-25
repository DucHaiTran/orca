import { makePaneKey } from '../../../src/shared/workspace-layout/stable-pane-id'
import type { RpcClient } from '../transport/rpc/rpc-client-contract'

/** A terminal agent's own session, as its tab last reported it. */
export type PaneProviderSession = { agent: string; id: string; transcriptPath?: string }

const providerByPane = new Map<string, PaneProviderSession>()

export function paneProviderSession(paneKey: string): PaneProviderSession | undefined {
  return providerByPane.get(paneKey)
}

export function rememberPaneProviderSession(
  paneKey: string,
  agent: string,
  provider: { id: string; transcriptPath?: string }
): void {
  providerByPane.set(paneKey, {
    agent,
    id: provider.id,
    ...(provider.transcriptPath ? { transcriptPath: provider.transcriptPath } : {})
  })
}

const text = (value: unknown): string | undefined =>
  typeof value === 'string' && value ? value : undefined

type Fields = Record<string, unknown> | null | undefined

/** What a computer answered for its open tabs, and when it was asked. */
export type OpenTabsRead = { at: number; result: unknown }

/** Remembers which agent session each open pane holds, for `paneProviderSession`. */
function rememberProviders(result: unknown): void {
  const snapshots = (result as Fields)?.snapshots
  for (const snapshot of Array.isArray(snapshots) ? (snapshots as Fields[]) : []) {
    for (const tab of Array.isArray(snapshot?.tabs) ? (snapshot.tabs as Fields[]) : []) {
      const status = tab?.agentStatus as Fields
      const provider = status?.providerSession as Fields
      const [tabId, leafId] = [text(tab?.parentTabId) ?? text(tab?.id), text(tab?.leafId)]
      const [agent, id] = [text(status?.agentType), text(provider?.id)]
      if (!tabId || !leafId || !agent || !id) {
        continue
      }
      try {
        rememberPaneProviderSession(makePaneKey(tabId, leafId), agent, {
          id,
          transcriptPath: text(provider?.transcriptPath)
        })
      } catch {
        // A leaf id that is not a UUID names no pane.
      }
    }
  }
}

const READ_EVERY_MS = 15_000
const reads = new WeakMap<RpcClient, { at: number; read: Promise<OpenTabsRead | null> }>()

/** Reads a computer's open tabs, at most once per 15 s; null where it did not say. */
export function readOpenTabs(client: RpcClient): Promise<OpenTabsRead | null> {
  const known = reads.get(client)
  if (known && Date.now() - known.at < READ_EVERY_MS) {
    return known.read
  }
  const at = Date.now()
  const read = client.sendRequest('session.tabs.listAll').then(
    (response) => {
      if (!response.ok) {
        return null
      }
      rememberProviders(response.result)
      return { at, result: response.result }
    },
    () => null
  )
  reads.set(client, { at, read })
  return read
}
