import type { SizeTarget } from '../../session-sizes/session-size-store'
import { botSizeTarget, sessionSizeTarget } from '../../session-sizes/size-targets'
import type { RecentScreen } from './recent-screen-rows'

/** What a Recent row's size is of; a plain terminal, a file or a room stores nothing of its own. */
export function recentSizeTarget(entry: RecentScreen, hasAgent = false): SizeTarget | null {
  if (entry.kind === 'bot') {
    return botSizeTarget(entry.hostId, entry.targetId, entry.path, entry.executionHost)
  }
  return entry.kind === 'agent' || (entry.kind === 'terminal' && hasAgent)
    ? sessionSizeTarget(entry.hostId, entry.paneKey, entry.executionHost)
    : null
}
