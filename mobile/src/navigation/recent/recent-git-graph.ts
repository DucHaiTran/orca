import { parseWorkspaceKey } from '../../../../src/shared/workspace/identity/workspace-scope'
import { isFloatingWorkspaceWorktreeId } from '../../session/floating-workspace'
import type { RecentScreen } from './recent-screens'

/** The graph reads the workspace's checked-out branch; folders, bots and rooms have none. */
export function hasGitGraph(entry: RecentScreen): boolean {
  return (
    entry.kind !== 'bot' &&
    entry.kind !== 'group' &&
    entry.kind !== 'gitGraph' &&
    // A server's Orca may predate the graph.
    !entry.executionHost &&
    !isFloatingWorkspaceWorktreeId(entry.targetId) &&
    parseWorkspaceKey(entry.targetId)?.type !== 'folder'
  )
}
