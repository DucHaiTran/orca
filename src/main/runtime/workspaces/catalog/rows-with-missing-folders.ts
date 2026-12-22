import { isRepoOnCatalogHost } from '../../../../shared/execution-host/execution-host'
import type { ProjectExecutionRuntimeResolution } from '../../../../shared/execution-host/project-execution-runtime'
import { mapWithConcurrency } from '../../../../shared/concurrency/map-with-concurrency'
import { withTimeout } from '../../../../shared/concurrency/promise-timeout-fallback'
import type { Repo } from '../../../../shared/repository/repo-types'
import type { GitWorktreeInfo } from '../../../../shared/worktree/types'
import { readMissingWorkspaceFolder } from '../../../workspaces/catalog/folder-presence'
import { getLocalProjectWorktreeGitOptionsForRuntime } from '../../../workspaces/execution-host/project-runtime-git-options'
import { parseWslPath } from '../../../wsl/filesystem/unc-path-access'

// A drive that doesn't answer must not hold the list.
const MISSING_FOLDER_PROBE_TIMEOUT_MS = 1000
const MISSING_FOLDER_PROBE_CONCURRENCY = 4

// A cached scan hands out the same rows on every read, so its folders are looked at once per scan.
const probedScans = new WeakMap<GitWorktreeInfo[], Promise<GitWorktreeInfo[]>>()

/** Marks this computer's rows whose folder, or whose project's folder, is gone. */
export function withMissingFolders(
  repo: Repo,
  rows: GitWorktreeInfo[],
  projectRuntimeByRepoId: ReadonlyMap<string, ProjectExecutionRuntimeResolution>,
  scanned: boolean
): Promise<GitWorktreeInfo[]> {
  const probe = () => probeRows(repo, rows, projectRuntimeByRepoId)
  if (!scanned) {
    // Last-known rows of a project that can't be read now: the folders may have gone since.
    return probe()
  }
  const known = probedScans.get(rows) ?? probe()
  probedScans.set(rows, known)
  return known
}

async function probeRows(
  repo: Repo,
  rows: GitWorktreeInfo[],
  projectRuntimeByRepoId: ReadonlyMap<string, ProjectExecutionRuntimeResolution>
): Promise<GitWorktreeInfo[]> {
  if (
    !isRepoOnCatalogHost(repo) ||
    parseWslPath(repo.path) ||
    getLocalProjectWorktreeGitOptionsForRuntime(repo, projectRuntimeByRepoId.get(repo.id)).wslDistro
  ) {
    return rows
  }
  return mapWithConcurrency(rows, MISSING_FOLDER_PROBE_CONCURRENCY, async (row) => {
    if (row.isBare || row.removalError) {
      return row
    }
    const missingFolder = await withTimeout(
      readMissingWorkspaceFolder(repo.path, row.path),
      MISSING_FOLDER_PROBE_TIMEOUT_MS,
      'unreachable' as const
    )
    return missingFolder ? { ...row, missingFolder } : row
  })
}
