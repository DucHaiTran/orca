import { useEffect, useSyncExternalStore } from 'react'
import { useAppStore } from '@/store/index'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import { callRuntimeRpc } from '@/runtime/rpc/calls/runtime-rpc-call'
import { toRuntimeWorktreeSelector } from '@/runtime/rpc/targets/runtime-worktree-selector'
import { gitGraphScope, gitGraphSupport } from '@/lib/source-control/graph/git-graph-tab'
import { getRepoExecutionHostId } from '../../../../../../shared/execution-host/execution-host'
import {
  gitRepoLeads,
  isMainCheckoutOf
} from '../../../../../../shared/repository/git-repo-groups/git-repo-leads'
import type { Repo } from '../../../../../../shared/repository/repo-types'
import type { GitGraphQueryResult } from '../../../../../../shared/git/graph/git-graph-operation-types'

// Display only: stored projects, their order, menus and settings stay as they are.
const STORAGE_KEY = 'orca.sidebar.mergeSameGitRepoProjects'
const listeners = new Set<() => void>()
// A project's repo does not change, so one answer per project serves every later render.
const commonDirs = new Map<string, string | null>()
let enabled = readEnabled()
let gitRepos: readonly Repo[] = []
let leadOf: ((repoId: string) => string) | undefined

function readEnabled(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) !== 'false'
  } catch {
    return true
  }
}

const hostOf = (repo: Repo): string => getRepoExecutionHostId(repo)
const cacheKey = (repo: Repo): string => `${hostOf(repo)}\n${repo.id}`

function publish(): void {
  const leads = enabled
    ? gitRepoLeads(
        gitRepos,
        // The same path on two computers is two repos.
        (repo) => {
          const dir = commonDirs.get(cacheKey(repo))
          return dir ? `${hostOf(repo)}\n${dir}` : dir
        },
        (repo, key) => isMainCheckoutOf(repo.path, key.slice(key.indexOf('\n') + 1))
      )
    : new Map<Repo, Repo>()
  const byId = new Map([...leads].map(([member, lead]) => [member.id, lead.id]))
  leadOf = byId.size > 0 ? (repoId) => byId.get(repoId) ?? repoId : undefined
  for (const listener of listeners) {
    listener()
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function setMergeSameGitRepoProjects(on: boolean): void {
  enabled = on
  try {
    window.localStorage.setItem(STORAGE_KEY, String(on))
  } catch {
    // Private storage: the choice lasts until reload.
  }
  publish()
}

export function useMergeSameGitRepoProjects(): boolean {
  return useSyncExternalStore(subscribe, () => enabled)
}

/** The project whose section a project's rows show under; undefined when nothing merges. */
export function sidebarRepoLeadOf(): ((repoId: string) => string) | undefined {
  return leadOf
}

export function useSidebarRepoLeadOf(): ((repoId: string) => string) | undefined {
  return useSyncExternalStore(subscribe, () => leadOf)
}

/** Undefined: not known yet (no workspace listed, host not answering), so asked again later. */
async function readCommonDir(repo: Repo): Promise<string | null | undefined> {
  const worktrees = useAppStore.getState().worktreesByRepo[repo.id] ?? []
  const worktree = worktrees.find((candidate) => candidate.isMainWorktree) ?? worktrees[0]
  const scope = worktree ? gitGraphScope(worktree.id) : null
  const support = worktree ? gitGraphSupport(worktree.id) : null
  if (!worktree || !scope || support === null) {
    return undefined
  }
  if (!support) {
    // A host too old to say keeps its projects apart.
    return null
  }
  try {
    const result = await callRuntimeRpc<GitGraphQueryResult>(scope.target, 'git.graphQuery', {
      worktree: toRuntimeWorktreeSelector(worktree.id),
      query: { kind: 'repoIdentity' }
    })
    return result.kind === 'repoIdentity' ? result.commonDir : null
  } catch {
    return undefined
  }
}

/** Reads each git project's common dir while merging is on; the sidebar list mounts it. */
export function useSidebarGitRepoIdentities(): void {
  const on = useMergeSameGitRepoProjects()
  const repos = useAppStoreKey('repos')
  const worktreesByRepo = useAppStoreKey('worktreesByRepo')
  useEffect(() => {
    if (!on) {
      return
    }
    gitRepos = repos.filter((repo) => repo.kind !== 'folder')
    publish()
    const missing = gitRepos.filter((repo) => !commonDirs.has(cacheKey(repo)))
    if (missing.length === 0) {
      return
    }
    let live = true
    void (async () => {
      // A few at a time, so a long project list does not queue dozens of git calls at once.
      for (let start = 0; start < missing.length && live; start += 4) {
        const batch = missing.slice(start, start + 4)
        const dirs = await Promise.all(batch.map(readCommonDir))
        batch.forEach((repo, index) => {
          const dir = dirs[index]
          if (dir !== undefined) {
            commonDirs.set(cacheKey(repo), dir)
          }
        })
      }
      if (live) {
        publish()
      }
    })()
    return () => {
      live = false
    }
  }, [on, repos, worktreesByRepo])
}
