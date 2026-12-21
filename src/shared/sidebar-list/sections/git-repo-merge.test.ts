import { describe, expect, it } from 'vitest'
import type { Repo } from '../../repository/repo-types'
import type { Worktree } from '../../worktree/types'
import { gitRepoLeads, isMainCheckoutOf } from '../../repository/git-repo-groups/git-repo-leads'
import { buildOrderedGroups } from './worktree-grouping'

const repo = (id: string, path: string): Repo => ({
  id,
  path,
  displayName: id,
  badgeColor: '#000000',
  addedAt: 0
})

const worktree = (id: string, repoId: string, path: string): Worktree => ({
  id,
  repoId,
  path,
  branch: `refs/heads/${id}`,
  head: 'abc123',
  isBare: false,
  isMainWorktree: false,
  linkedIssue: null,
  linkedPR: null,
  linkedLinearIssue: null,
  isArchived: false,
  comment: '',
  isUnread: false,
  isPinned: false,
  displayName: id,
  sortOrder: 0,
  lastActivityAt: 0
})

describe('projects that share one git repo', () => {
  it('lead with the project holding the main checkout, whatever the order', () => {
    const dirs: Record<string, string | null> = {
      wt: '/src/app/.git',
      app: '/src/app/.git',
      other: '/src/other/.git',
      folder: null
    }
    const path: Record<string, string> = {
      wt: '/src/app-wt',
      app: '/src/app/',
      other: '/src/other',
      folder: '/x'
    }
    const leads = gitRepoLeads(
      ['wt', 'app', 'other', 'folder'],
      (id) => dirs[id],
      (id, dir) => isMainCheckoutOf(path[id]!, dir)
    )
    expect([...leads]).toEqual([
      ['wt', 'app'],
      ['app', 'app']
    ])
    expect(isMainCheckoutOf('C:\\src\\app', 'C:/src/app/.git')).toBe(true)
  })

  it('show under one section without changing which project each workspace belongs to', () => {
    const app = repo('app', '/src/app')
    const wtProject = repo('wt', '/src/app-wt')
    const rows = [worktree('a', 'app', '/src/app'), worktree('b', 'wt', '/src/app-wt')]
    const group = (repoLeadOf?: (repoId: string) => string) =>
      buildOrderedGroups({
        groupBy: 'repo',
        naturalWorktrees: rows,
        repoMap: new Map([
          [app.id, app],
          [wtProject.id, wtProject]
        ]),
        prGroupOf: () => 'in-progress',
        workspaceStatuses: [],
        projectIndex: null,
        placeholderRepoIds: new Set(),
        importedWorktreesByRepo: new Map(),
        newExternalWorktreesInboxByRepo: new Map(),
        pendingByRepo: new Map(),
        repoOrder: undefined,
        projectOrderBy: 'manual',
        repoLeadOf
      })
    expect(group().map(([, section]) => section.items.map((row) => row.id))).toEqual([['a'], ['b']])
    const merged = group((repoId) => (repoId === 'wt' ? 'app' : repoId))
    expect(merged).toHaveLength(1)
    const [, section] = merged[0]!
    expect(section.repo?.id).toBe('app')
    expect(section.items.map((row) => [row.id, row.repoId])).toEqual([
      ['a', 'app'],
      ['b', 'wt']
    ])
  })
})
