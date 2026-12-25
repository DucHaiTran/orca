import { isFloatingWorkspaceWorktreeId } from '../../session/floating-workspace'
import { parseWorkspaceKey } from '../../../../src/shared/workspace/identity/workspace-scope'
import { recentRepoRoot } from './recent-repos'
import type { RecentScreen } from './recent-screens'

/** Where a repo's menu opens things: its root checkout on the computer it was last used on. */
export type RecentRepoTarget = {
  hostId: string
  repo: string
  worktreeId: string
  path?: string
  executionHost?: string
  /** Folders and server workspaces have no graph. */
  graph: boolean
}

/**
 * The repo's main checkout when the computer's list named one (its current branch is the main
 * branch the graph opens on), else the worktree of its newest row or kept marker.
 */
export function recentRepoTarget(
  repo: string,
  entries: readonly RecentScreen[]
): RecentRepoTarget | null {
  const sorted = [...entries].sort((a, b) => b.at - a.at)
  const newest = sorted.find((entry) => entry.kind !== 'bot' && entry.kind !== 'group')
  if (!newest) {
    return null
  }
  const root = recentRepoRoot(newest.hostId, repo)
  const worktreeId = root?.worktreeId ?? newest.targetId
  const path = root ? root.path : newest.path
  return {
    hostId: newest.hostId,
    repo,
    worktreeId,
    ...(path ? { path } : {}),
    ...(newest.executionHost ? { executionHost: newest.executionHost } : {}),
    graph:
      !newest.executionHost &&
      !isFloatingWorkspaceWorktreeId(worktreeId) &&
      parseWorkspaceKey(worktreeId)?.type !== 'folder'
  }
}

/** A repo's Git Graph or Agent history, as Recent opens it. */
export function recentRepoScreen(
  kind: 'gitGraph' | 'agentHistory',
  at: RecentRepoTarget
): RecentScreen {
  return {
    kind,
    title: at.repo,
    subtitle: at.repo,
    hostId: at.hostId,
    targetId: at.worktreeId,
    ...(at.executionHost ? { executionHost: at.executionHost } : {}),
    at: Date.now()
  }
}
