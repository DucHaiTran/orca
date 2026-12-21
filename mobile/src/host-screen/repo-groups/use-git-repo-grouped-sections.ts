import { useEffect, useMemo } from 'react'
import { publishRecentRepoRows, publishRecentRepos } from '../../navigation/recent/recent-repos'
import type { RpcClient } from '../../transport/rpc/rpc-client-contract'
import type { Worktree } from '../../worktree/workspace-list/workspace-list-types'
import type { HostListSections } from '../workspace-list/use-host-list-sections'
import { groupSectionsByGitRepo } from './group-sections-by-git-repo'
import { useGitRepoIdentities } from './use-git-repo-identities'
import { useWorkspaceListPhoneOptions } from './workspace-list-phone-options'

/** The list with every git repo's projects under one header, when this phone groups them. */
export function useGitRepoGroupedSections(
  result: HostListSections,
  client: RpcClient | null,
  hostId: string | undefined,
  rows: readonly Worktree[]
): HostListSections {
  const { groupByGitRepo } = useWorkspaceListPhoneOptions()
  const commonDirOf = useGitRepoIdentities({ client, hostId, rows, enabled: groupByGitRepo })
  useEffect(() => {
    if (hostId) {
      const names = recentRepoNames(rows, groupByGitRepo ? commonDirOf : null)
      publishRecentRepos(hostId, names)
      publishRecentRepoRows(hostId, rows, (row) => names.get(row.worktreeId))
    }
  }, [hostId, rows, groupByGitRepo, commonDirOf])
  return useMemo(
    () =>
      groupByGitRepo
        ? {
            ...result,
            sections: groupSectionsByGitRepo(result.sections, commonDirOf),
            rawSections: groupSectionsByGitRepo(result.rawSections, commonDirOf)
          }
        : result,
    [result, groupByGitRepo, commonDirOf]
  )
}

/** Each workspace's repo (or folder) name for Recent; worktrees of one repo take its main worktree's. */
function recentRepoNames(
  rows: readonly Worktree[],
  commonDirOf: ((worktreeId: string) => string | null | undefined) | null
): Map<string, string> {
  const listed = rows.filter((row) => !row.botHome)
  const nameOfDir = new Map<string, string>()
  for (const row of listed) {
    const dir = commonDirOf?.(row.worktreeId)
    if (dir && row.repo && (row.isMainWorktree || !nameOfDir.has(dir))) {
      nameOfDir.set(dir, row.repo)
    }
  }
  const names = new Map<string, string>()
  for (const row of listed) {
    const dir = commonDirOf?.(row.worktreeId)
    const name = (dir ? nameOfDir.get(dir) : undefined) ?? row.repo
    if (name) {
      names.set(row.worktreeId, name)
    }
  }
  return names
}
