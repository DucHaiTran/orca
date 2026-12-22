import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Repo } from '../../../../shared/repository/repo-types'
import type { RuntimeStore } from '../../construction/runtime-store-contract'
import { forgetMissingWorktree } from './forget-missing-worktree'

let root: string
let repoPath: string
let checkout: string
let calls: string[]

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'forget-worktree-'))
  repoPath = join(root, 'repo')
  checkout = join(root, 'checkout')
  calls = []
  await mkdir(repoPath)
  await mkdir(checkout)
  await writeFile(join(checkout, 'unsaved.txt'), 'work')
})
afterEach(() => rm(root, { recursive: true, force: true }))

function forget(path = checkout, unregistered: { replacementCheckoutAtPath?: true } = {}) {
  const repo = { id: 'r1', path: repoPath, displayName: 'repo', kind: 'git' } as Repo
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: only what the guard reads.
  const store = {
    getRepos: () => [repo],
    getRepo: () => repo,
    getProjects: () => [],
    getSettings: () => ({}),
    getAllWorktreeMeta: () => ({}),
    getWorktreeMeta: () => undefined
  } as unknown as RuntimeStore
  return forgetMissingWorktree({
    store,
    target: {
      id: `r1::${path}`,
      repoId: 'r1',
      path,
      owner: { kind: 'resolved', repo, ownerCount: 1 }
    },
    assertNoLiveChildWorker: () => {},
    unregister: async (_id, options) => {
      calls.push(
        `unregister missing-only=${options.requireMissingCheckout} branch=${options.deleteBranch}`
      )
      return unregistered
    },
    stopTerminals: async () => void calls.push('stop'),
    purgeRecord: async () => void calls.push('purge')
  })
}

describe('forgetMissingWorktree', () => {
  it('drops only the record when the project is gone, and leaves the folder that is still there', async () => {
    await rename(repoPath, join(root, 'moved'))
    await forget()
    expect(calls).toEqual(['stop', 'purge'])
    expect(await readFile(join(checkout, 'unsaved.txt'), 'utf8')).toBe('work')
  })

  it('unregisters a deleted folder through the missing-only path and keeps its branch', async () => {
    await rm(checkout, { recursive: true })
    await forget()
    expect(calls).toEqual(['unregister missing-only=true branch=false'])
  })

  it('removes nothing while the folder is there, may be on an unmounted drive, or is the main one', async () => {
    await expect(forget()).rejects.toThrow('The folder is back')
    await expect(forget(repoPath)).rejects.toThrow('main folder')
    await mkdir(join(root, 'nas'))
    await expect(forget(join(root, 'nas', 'checkout'))).rejects.toThrow('not connected')
    expect(calls).toEqual([])
  })
})
