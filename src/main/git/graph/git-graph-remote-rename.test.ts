import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { GitGraphOperationSchema } from '../../../shared/rpc-contract/source-control/git-graph-params'
import { runGitGraphOperation } from './git-graph-operations'

let root: string
let repo: string
const git = (cwd: string, ...args: string[]) =>
  execFileSync(
    'git',
    [
      '-c',
      'user.name=t',
      '-c',
      'user.email=t@example.invalid',
      '-c',
      'commit.gpgsign=false',
      ...args
    ],
    { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }
  ).trim()

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'orca-remote-rename-'))
  const upstream = join(root, 'upstream.git')
  repo = join(root, 'repo')
  git(root, 'init', '--bare', upstream)
  git(root, 'init', repo)
  git(repo, 'commit', '--allow-empty', '-m', 'one')
  git(repo, 'branch', '-M', 'main')
  git(repo, 'remote', 'add', 'origin', upstream)
  git(repo, 'push', '-u', 'origin', 'main')
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

it('moves the tracking branches and upstreams to the new name', async () => {
  await runGitGraphOperation(repo, { kind: 'renameRemote', name: 'origin', newName: 'github' })
  expect(git(repo, 'remote')).toBe('github')
  expect(git(repo, 'rev-parse', '--abbrev-ref', 'main@{upstream}')).toBe('github/main')
  expect(git(repo, 'for-each-ref', '--format=%(refname)', 'refs/remotes')).toBe(
    'refs/remotes/github/main'
  )
})

it('says what git said and keeps both remotes when the name is taken', async () => {
  git(repo, 'remote', 'add', 'fork', join(root, 'upstream.git'))
  await expect(
    runGitGraphOperation(repo, { kind: 'renameRemote', name: 'origin', newName: 'fork' })
  ).rejects.toThrow(/fork already exists/)
  expect(git(repo, 'remote').split(/\r?\n/)).toEqual(['fork', 'origin'])
})

it('never hands git a name it would read as a flag', () => {
  const parse = (newName: string) =>
    GitGraphOperationSchema.safeParse({ kind: 'renameRemote', name: 'origin', newName }).success
  expect(parse('github')).toBe(true)
  expect(parse('--progress')).toBe(false)
  expect(parse('a b')).toBe(false)
})
