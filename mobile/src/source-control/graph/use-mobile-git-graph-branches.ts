import { useEffect, useMemo, useState } from 'react'
import * as z from 'zod'
import type {
  GitGraphBranch,
  GitGraphWorktree
} from '../../../../src/shared/git/graph/git-graph-operation-types'
import { salvagingArray } from '../../../../src/shared/validation/zod-salvage'
import type { ConnectionState } from '../../transport/connection/connection-state'
import type { RpcClient } from '../../transport/rpc/rpc-client-contract'
import type { MobileGitGraphRefs } from './mobile-git-graph-model'

const branchSchema = z.looseObject({
  id: z.string(),
  name: z.string(),
  revision: z.string(),
  remote: z.boolean(),
  worktreePath: z.string().optional()
})

const worktreeSchema = z.looseObject({
  path: z.string(),
  branch: z.string().optional(),
  head: z.string().optional(),
  current: z.boolean()
})

const resultSchema = z.looseObject({
  branches: salvagingArray(branchSchema),
  worktrees: salvagingArray(worktreeSchema)
})

export type MobileGitGraphBranches = {
  /** False on a host without the branches query: the graph then walks every ref. */
  supported: boolean
  branches: GitGraphBranch[]
  worktrees: GitGraphWorktree[]
}

/** A worktree's folder name, the way the desktop's worktree list labels it. */
export function worktreeFolderName(path: string): string {
  const parts = path.split(/[\\/]+/).filter(Boolean)
  return parts.at(-1) ?? path
}

/** The branches and worktrees of the graph's repo; reread on `reloadNonce`. */
export function useMobileGitGraphBranches({
  client,
  connState,
  worktreeId,
  reloadNonce
}: {
  client: RpcClient | null
  connState: ConnectionState
  worktreeId: string
  reloadNonce: number
}): MobileGitGraphBranches | null {
  const [state, setState] = useState<MobileGitGraphBranches | null>(null)
  useEffect(() => {
    if (!client || connState !== 'connected') {
      return
    }
    let live = true
    void client
      .sendRequest('git.graphQuery', { worktree: `id:${worktreeId}`, query: { kind: 'branches' } })
      .then(
        (response) => {
          if (!live) {
            return
          }
          const parsed = response.ok
            ? resultSchema.safeParse((response as { result: unknown }).result)
            : null
          setState(
            parsed?.success
              ? {
                  supported: true,
                  branches: parsed.data.branches as GitGraphBranch[],
                  worktrees: parsed.data.worktrees as GitGraphWorktree[]
                }
              : // Older hosts refuse the query kind; keep the graph working on every ref.
                { supported: false, branches: [], worktrees: [] }
          )
        },
        () => {
          if (live) {
            setState((prev) => prev ?? { supported: false, branches: [], worktrees: [] })
          }
        }
      )
    return () => {
      live = false
    }
  }, [client, connState, reloadNonce, worktreeId])
  return state
}

/** The refs the graph walks for the chosen filter and options; null until the branch list is in. */
export function useMobileGitGraphRefs(
  branches: MobileGitGraphBranches | null,
  filter: string | null,
  showRemotes: boolean
): MobileGitGraphRefs | null {
  return useMemo(() => {
    if (branches === null) {
      return null
    }
    if (filter) {
      return [filter]
    }
    // A detached HEAD sits on no local branch; only every ref keeps it in the graph.
    const detached = branches.worktrees.some((worktree) => worktree.current && !worktree.branch)
    if (!branches.supported || showRemotes || detached) {
      return 'all'
    }
    const locals = branches.branches.filter((branch) => !branch.remote).map((branch) => branch.id)
    // A repo with no local branch yet (or only a detached HEAD) still shows its history.
    return locals.length > 0 ? locals : 'all'
  }, [branches, filter, showRemotes])
}
