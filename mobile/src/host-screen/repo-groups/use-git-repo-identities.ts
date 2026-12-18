import { useEffect, useMemo, useState } from 'react'
import type { RpcClient } from '../../transport/rpc/rpc-client-contract'
import type { Worktree } from '../../worktree/workspace-list/workspace-list-types'

// A worktree's repo does not change, so one answer per worktree serves every later render.
const commonDirs = new Map<string, string | null>()
const cacheKey = (hostId: string, worktreeId: string) => `${hostId}\n${worktreeId}`

async function readCommonDir(client: RpcClient, worktreeId: string): Promise<string | null> {
  const response = await client.sendRequest('git.graphQuery', {
    worktree: `id:${worktreeId}`,
    query: { kind: 'repoIdentity' }
  })
  if (!response.ok) {
    // An older host refuses the kind; its rows stay under their own projects.
    return null
  }
  const result = (response as { result?: { kind?: unknown; commonDir?: unknown } }).result
  return result?.kind === 'repoIdentity' && typeof result.commonDir === 'string'
    ? result.commonDir
    : null
}

/** Each git workspace's common git dir on its host, read once and kept; folders have none. */
export function useGitRepoIdentities({
  client,
  hostId,
  rows,
  enabled
}: {
  client: RpcClient | null
  hostId: string | undefined
  rows: readonly Worktree[]
  enabled: boolean
}): (worktreeId: string) => string | null | undefined {
  const [revision, setRevision] = useState(0)
  const wanted = useMemo(
    () =>
      rows
        .filter((row) => row.workspaceKind !== 'folder-workspace' && row.botHome !== true)
        .map((row) => row.worktreeId),
    [rows]
  )
  useEffect(() => {
    if (!enabled || !client || !hostId) {
      return
    }
    const missing = wanted.filter((id) => !commonDirs.has(cacheKey(hostId, id)))
    if (missing.length === 0) {
      return
    }
    let live = true
    void (async () => {
      // A few at a time, so a long list does not queue dozens of git calls at once.
      for (let start = 0; start < missing.length && live; start += 4) {
        const batch = missing.slice(start, start + 4)
        const dirs = await Promise.all(
          batch.map((id) => readCommonDir(client, id).catch(() => undefined))
        )
        // A failed send is retried on a later render; only an answer is kept.
        batch.forEach((id, index) => {
          const dir = dirs[index]
          if (dir !== undefined) {
            commonDirs.set(cacheKey(hostId, id), dir)
          }
        })
      }
      if (live) {
        setRevision((value) => value + 1)
      }
    })()
    return () => {
      live = false
    }
  }, [client, hostId, wanted, enabled])
  return useMemo(
    () => (worktreeId: string) =>
      hostId && revision >= 0 ? commonDirs.get(cacheKey(hostId, worktreeId)) : undefined,
    [hostId, revision]
  )
}
