import { useEffect, useState } from 'react'
import { useRpcClientContext } from '../../transport/connection/client-context'
import { worktreeCatalogRead } from '../../worktree/catalog/worktree-catalog-operations'
import { fileRecentScreensUnderRepos } from './recent-screens'
import {
  hasRecentRepoRoots,
  publishRecentRepoRows,
  publishRecentRepos,
  type RecentRepoRow
} from './recent-repos'
import type { RecentItem } from './RecentScreenRow'

function readRepoNames(worktrees: readonly unknown[]): Map<string, string> {
  const names = new Map<string, string>()
  for (const row of worktrees) {
    const r = row as { worktreeId?: unknown; repo?: unknown; botHome?: unknown }
    if (typeof r.worktreeId === 'string' && typeof r.repo === 'string' && r.repo && !r.botHome) {
      names.set(r.worktreeId, r.repo)
    }
  }
  return names
}

function readRepoRows(worktrees: readonly unknown[]): RecentRepoRow[] {
  return worktrees.flatMap((row) => {
    const r = row as Record<string, unknown>
    if (typeof r.worktreeId !== 'string') {
      return []
    }
    const owner = r.botOwner as { botId?: unknown; released?: unknown } | null | undefined
    return [
      {
        worktreeId: r.worktreeId,
        repo: typeof r.repo === 'string' ? r.repo : null,
        path: typeof r.path === 'string' ? r.path : null,
        isMainWorktree: r.isMainWorktree === true,
        botHome: r.botHome,
        bot: typeof r.bot === 'string' ? r.bot : null,
        botOwner:
          owner && typeof owner.botId === 'string'
            ? {
                botId: owner.botId,
                ...(owner.released === true ? { released: true as const } : {})
              }
            : null
      }
    ]
  })
}

/**
 * Reads each connected host's list once: the repos of rows recorded without one, each repo's root
 * checkout for its menu, and which bot owns which workspace.
 */
export function useRecentRepoLookup(items: readonly RecentItem[], visible: boolean): number {
  const ctx = useRpcClientContext()
  const [revision, setRevision] = useState(0)
  const hosts = [
    ...new Set(
      items
        .filter(({ entry }) => entry.kind !== 'bot' && entry.kind !== 'group' && entry.targetId)
        .map(({ entry }) => entry.hostId)
        .filter((hostId) => !hasRecentRepoRoots(hostId))
    )
  ].sort()
  const wanted = hosts.join('\n')
  useEffect(() => {
    if (!visible || !wanted) {
      return
    }
    let live = true
    const clients = ctx.getAllClients()
    for (const hostId of wanted.split('\n')) {
      const client = clients.find((candidate) => candidate.hostId === hostId)?.client
      if (!client || ctx.getState(hostId) !== 'connected') {
        continue
      }
      void worktreeCatalogRead
        .request(client, { limit: 10000 })
        .then((reply) => {
          const catalog = worktreeCatalogRead.interpret(reply)
          if (!catalog.accepted) {
            return
          }
          const worktrees = catalog.value.worktrees ?? []
          publishRecentRepos(hostId, readRepoNames(worktrees))
          publishRecentRepoRows(hostId, readRepoRows(worktrees))
          fileRecentScreensUnderRepos(hostId)
          if (live) {
            setRevision((value) => value + 1)
          }
        })
        .catch(() => {
          // An older or busy host leaves its rows under Other.
        })
    }
    return () => {
      live = false
    }
  }, [ctx, visible, wanted])
  return revision
}
