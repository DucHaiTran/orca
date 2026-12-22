import {
  getRepoExecutionHostId,
  isRepoOnCatalogHost,
  type ExecutionHostId
} from '../../../../shared/execution-host/execution-host'
import { isFolderRepo } from '../../../../shared/repository/repo-kind'
import type { RemoveWorktreeResult } from '../../../../shared/worktree/create-types'
import { areWorktreePathsEqual } from '../../../git/worktrees/catalog/worktree-path-comparison'
import { readWorktreeMetaForRepo } from '../../../persistence/host-qualified-worktree-meta'
import { assertWslMoveWorkspaceWritable } from '../../../persistence/moving-wsl-projects/quiescence/wsl-move-scope-guard'
import {
  readFolderPresence,
  readMissingWorkspaceFolder
} from '../../../workspaces/catalog/folder-presence'
import { getLocalProjectWorktreeGitOptions } from '../../../workspaces/execution-host/project-runtime-git-options'
import { parseWslPath } from '../../../wsl/filesystem/unc-path-access'
import type { RuntimeStore } from '../../construction/runtime-store-contract'
import type {
  RemoveManagedWorktreeOptions,
  RuntimeWorktreeRemovalTarget
} from '../catalog/runtime-worktree-selection'

/**
 * Takes a workspace whose folder, or whose project's folder, is gone off Orca's list. Deletes nothing on
 * disk: a folder that is still there stays, and so does the branch.
 */
export async function forgetMissingWorktree(args: {
  store: RuntimeStore
  target: RuntimeWorktreeRemovalTarget
  assertNoLiveChildWorker: (worktreeId: string, hostId: ExecutionHostId) => void
  /** Drops Git's own registration too; only for a project whose repository can still be read. */
  unregister: (
    worktreeId: string,
    options: RemoveManagedWorktreeOptions
  ) => Promise<RemoveWorktreeResult>
  stopTerminals: (worktreeId: string) => Promise<void>
  purgeRecord: (target: { id: string; repoId: string }, hostId: ExecutionHostId) => Promise<void>
}): Promise<void> {
  const { store, target } = args
  const repo = target.owner?.kind === 'resolved' ? target.owner.repo : undefined
  if (
    !repo ||
    isFolderRepo(repo) ||
    !isRepoOnCatalogHost(repo) ||
    parseWslPath(repo.path) ||
    getLocalProjectWorktreeGitOptions(store, repo).wslDistro
  ) {
    throw new Error('Orca can only check for a missing folder in a Git project on this computer.')
  }
  if (areWorktreePathsEqual(repo.path, target.path)) {
    throw new Error("This is the project's main folder. Remove the project instead.")
  }
  const hostId = getRepoExecutionHostId(repo)
  assertWslMoveWorkspaceWritable(store, target.id)
  if (readWorktreeMetaForRepo(store, target.id, repo)?.taskFolderMembers?.length) {
    // Removing it would also delete its companion checkouts.
    throw new Error('This workspace has companion checkouts. Remove it from the desktop app.')
  }
  const missing = await readMissingWorkspaceFolder(repo.path, target.path)
  if (missing === undefined) {
    throw new Error(`The folder is back: ${target.path}. Nothing was removed.`)
  }
  if (missing === 'unreachable') {
    throw new Error(
      `Orca can't tell whether the folder was deleted or its drive is not connected: ${target.path}. Nothing was removed.`
    )
  }
  if ((await readFolderPresence(repo.path)) === 'present') {
    const result = await args.unregister(target.id, {
      hostId,
      force: true,
      deleteBranch: false,
      requireMissingCheckout: true,
      waitForBackgroundRemoval: true
    })
    if (result.replacementCheckoutAtPath) {
      throw new Error(
        `Git still lists ${target.path} as a worktree in use, or locked. Nothing was removed.`
      )
    }
    return
  }
  args.assertNoLiveChildWorker(target.id, hostId)
  await args.stopTerminals(target.id)
  await args.purgeRecord(target, hostId)
}
