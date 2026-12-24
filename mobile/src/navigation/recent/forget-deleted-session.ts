import { markRecentPinDeleted } from './recent-pins'
import { forgetRecentSession } from './recent-screens'

/** A session whose history was deleted leaves Recent; its pin stays to say it is gone. */
export function forgetDeletedSession(session: {
  hostId: string
  worktreeId: string
  paneKey: string
}): void {
  const { hostId, worktreeId: targetId, paneKey } = session
  forgetRecentSession({ hostId, targetId, paneKey })
  void markRecentPinDeleted({ kind: 'agent', title: '', hostId, targetId, paneKey, at: 0 })
}
