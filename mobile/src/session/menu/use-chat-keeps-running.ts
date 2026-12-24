import { useSyncExternalStore } from 'react'
import { chatPaneKeySessionId } from '../../../../src/shared/agent-session/view/chat-pane-address'
import type { RpcClient } from '../../transport/rpc/rpc-client-contract'
import { mobileStructuredSessionStatusFeed } from '../native-chat/agent-session/mobile-structured-session-status-feed'

const noSubscription = () => () => {}

/** Whether closing this chat only hides its tab, as its computer says; false until it has said so. */
export function useChatKeepsRunning(
  client: RpcClient | null,
  paneKey: string | undefined
): boolean {
  const sessionId = paneKey ? chatPaneKeySessionId(paneKey) : null
  const feed = client && sessionId ? mobileStructuredSessionStatusFeed(client) : null
  const read = () =>
    sessionId !== null && feed?.getSnapshot().get(sessionId)?.keepRunningOnClose === true
  return useSyncExternalStore(feed?.subscribe ?? noSubscription, read, read)
}
