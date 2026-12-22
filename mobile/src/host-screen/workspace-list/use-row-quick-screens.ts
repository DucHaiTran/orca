import { useCallback } from 'react'
import { MOBILE_AI_VAULT_CAPABILITY } from '../../agent-history/agent-history-capability'
import { isRemoteExecutionHostId } from '../../../../src/shared/execution-host/execution-host'
import { folderIdOfSelector } from '../../../../src/shared/workspace/identity/workspace-scope'
import type { Worktree } from '../../worktree/workspace-list/workspace-list-types'
import type { WorktreeQuickScreen } from '../workspace-actions/use-open-worktree-screen'

/** The screens a workspace row opens directly: Agent history, Git Graph and Files. */
export function useRowQuickScreens(
  hostCapabilities: readonly string[]
): (row: Worktree) => WorktreeQuickScreen[] {
  const hasAgentHistory = hostCapabilities.includes(MOBILE_AI_VAULT_CAPABILITY)
  // A server's row may run an older Orca, so only the paired computer's rows offer the newer screens.
  return useCallback(
    (row: Worktree): WorktreeQuickScreen[] => {
      if (row.botHome === true) {
        return []
      }
      const onServer = isRemoteExecutionHostId(row.hostId ?? '')
      const isFolder =
        row.workspaceKind === 'folder-workspace' || folderIdOfSelector(row.worktreeId) !== undefined
      return [
        ...(hasAgentHistory && !onServer ? (['agentHistory'] as const) : []),
        ...(!isFolder && !onServer ? (['gitGraph'] as const) : []),
        'files' as const
      ]
    },
    [hasAgentHistory]
  )
}
