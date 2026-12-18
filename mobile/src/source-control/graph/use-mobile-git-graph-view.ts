import { useCallback, useEffect, useMemo, useState } from 'react'
import { Cloud, FolderGit2, RefreshCw, Server } from 'lucide-react-native'
import type { ActionSheetAction } from '../../components/sheets/ActionSheetModal'
import type { Translate } from '../../i18n/mobile-i18n'
import { recordRecentScreen } from '../../navigation/recent/recent-screens'
import { useWorkspaceExecutionHost } from '../../navigation/workspace-execution-host'
import type { ConnectionState } from '../../transport/connection/connection-state'
import type { RpcClient } from '../../transport/rpc/rpc-client-contract'
import { setGitGraphOptions, useGitGraphOptions, type GitGraphOptions } from './git-graph-options'
import type { MobileGitGraphRowWorktree } from './MobileGitGraphRow'
import {
  useMobileGitGraphBranches,
  useMobileGitGraphRefs,
  worktreeFolderName
} from './use-mobile-git-graph-branches'

/** What the graph shows: the saved options, the branch filter and the refs it walks, and worktree marks. */
export function useMobileGitGraphView({
  client,
  connState,
  hostId,
  worktreeId,
  title,
  place
}: {
  client: RpcClient | null
  connState: ConnectionState
  hostId: string
  worktreeId: string
  title: string
  place?: string
}) {
  const options = useGitGraphOptions()
  const [branchNonce, setBranchNonce] = useState(0)
  const [filter, setFilter] = useState<string | null>(null)
  const branches = useMobileGitGraphBranches({
    client,
    connState,
    worktreeId,
    reloadNonce: branchNonce
  })
  // A remote filter goes with the remote branches; a deleted branch's filter goes with it.
  useEffect(() => {
    if (
      filter &&
      ((!options.showRemotes && filter.startsWith('refs/remotes/')) ||
        (branches?.supported && !branches.branches.some((branch) => branch.id === filter)))
    ) {
      setFilter(null)
    }
  }, [branches, filter, options.showRemotes])
  const refs = useMobileGitGraphRefs(branches, filter, options.showRemotes)
  const executionHost = useWorkspaceExecutionHost()
  useEffect(() => {
    recordRecentScreen({
      kind: 'gitGraph',
      title,
      ...(place ? { subtitle: place } : {}),
      hostId,
      targetId: worktreeId,
      ...(executionHost ? { executionHost } : {})
    })
  }, [hostId, worktreeId])
  const currentWorktreePath = branches?.worktrees.find((worktree) => worktree.current)?.path
  // Each worktree's HEAD commit, this worktree first, so its chip is the one a crowded row shows.
  const worktreesByCommit = useMemo(() => {
    const map = new Map<string, MobileGitGraphRowWorktree[]>()
    if (!options.showWorktrees || !branches) {
      return map
    }
    for (const worktree of branches.worktrees) {
      if (!worktree.head) {
        continue
      }
      const list = map.get(worktree.head) ?? []
      const entry = { name: worktreeFolderName(worktree.path), current: worktree.current }
      if (worktree.current) {
        list.unshift(entry)
      } else {
        list.push(entry)
      }
      map.set(worktree.head, list)
    }
    return map
  }, [branches, options.showWorktrees])
  const reloadBranches = useCallback(() => setBranchNonce((n) => n + 1), [])
  return {
    options,
    branches,
    filter,
    setFilter,
    refs,
    reloadBranches,
    currentWorktreePath,
    worktreesByCommit
  }
}

/** The graph's ⋯ menu: the two view options, then fetch and the remotes manager. */
export function gitGraphOptionsMenu({
  t,
  options,
  canFetch,
  fetchAll,
  openRemotes
}: {
  t: Translate
  options: GitGraphOptions
  canFetch: boolean
  fetchAll: () => void
  openRemotes: () => void
}): ActionSheetAction[] {
  return [
    {
      id: 'showRemotes',
      label: t('sourceControl.gitGraph.showRemotes', 'Show remote branches'),
      icon: Cloud,
      checked: options.showRemotes,
      group: 'view',
      closeBeforePress: true,
      onPress: () => setGitGraphOptions({ showRemotes: !options.showRemotes })
    },
    {
      id: 'showWorktrees',
      label: t('sourceControl.gitGraph.showWorktrees', 'Show worktrees'),
      icon: FolderGit2,
      checked: options.showWorktrees,
      group: 'view',
      closeBeforePress: true,
      onPress: () => setGitGraphOptions({ showWorktrees: !options.showWorktrees })
    },
    {
      id: 'fetch',
      label: t('sourceControl.gitGraph.fetchAll', 'Fetch all remotes'),
      icon: RefreshCw,
      group: 'remote',
      closeBeforePress: true,
      disabled: !canFetch,
      onPress: fetchAll
    },
    {
      id: 'remotes',
      label: t('sourceControl.gitGraph.remotesEllipsis', 'Remotes…'),
      icon: Server,
      group: 'remote',
      closeBeforePress: true,
      disabled: !canFetch,
      onPress: openRemotes
    }
  ]
}
