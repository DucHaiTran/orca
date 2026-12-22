import { WorktreeForget } from '../../../../../shared/rpc-contract/workspaces/worktree-params'
import { queueWorkspaceDelete } from '../../../workspaces/lifecycle/workspace-lifecycle-commands'
import { defineMethod, notShared } from '../../core'
import { resolvePairedCallerHostId } from '../pairing/paired-caller-host-id'

export const WORKTREE_FORGET_METHOD = defineMethod({
  name: 'worktree.forget',
  ...notShared('workspace'),
  params: WorktreeForget,
  handler: async (params, { runtime }) => {
    const hostId = resolvePairedCallerHostId(
      () => runtime.listRepos(),
      params.worktree,
      params.hostId
    )
    await queueWorkspaceDelete(
      runtime,
      params.worktree,
      hostId,
      { requireMissingCheckout: true },
      () => runtime.resolveWorktreeRemovalTarget(params.worktree, hostId),
      (target) => runtime.forgetMissingManagedWorktree(target)
    )
    return { forgotten: true as const }
  }
})
