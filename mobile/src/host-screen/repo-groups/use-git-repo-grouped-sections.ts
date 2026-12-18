import { useMemo } from 'react'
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
