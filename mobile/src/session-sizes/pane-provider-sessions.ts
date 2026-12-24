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

/** Reads which agent session each open pane holds now, for `paneProviderSession`. */
export async function readPaneProviderSessions(client: RpcClient): Promise<void> {
  const response = await client.sendRequest('session.tabs.listAll')
  const snapshots = response.ok ? (response.result as Fields)?.snapshots : null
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
        const transcriptPath = text(provider?.transcriptPath)
        rememberPaneProviderSession(makePaneKey(tabId, leafId), agent, {
          id,
          ...(transcriptPath ? { transcriptPath } : {})
        })
      } catch {
        // A leaf id that is not a UUID names no pane.
      }
    }
  }
}
