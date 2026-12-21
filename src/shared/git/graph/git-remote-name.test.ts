import { execFileSync } from 'node:child_process'
import { expect, it } from 'vitest'
import { gitRemoteNameProblem, isValidGitRemoteName } from './git-remote-name'

const NAMES = [
  'origin',
  'my-fork',
  'team/fork',
  'a.b',
  'nhánh',
  '-x',
  'a b',
  'a..b',
  'a~1',
  'a^',
  'a:b',
  'a?',
  'a*',
  'a[b',
  'a\\b',
  'a@{b',
  '.a',
  'a/.b',
  'a.lock',
  'a/',
  '/a',
  'a//b',
  'a.',
  'a\u0007'
]

it('takes exactly the names git takes for a remote', () => {
  const gitTakes = (name: string) => {
    if (name.startsWith('-')) {
      return false
    }
    try {
      execFileSync('git', ['check-ref-format', `refs/remotes/${name}/x`], { stdio: 'ignore' })
      return true
    } catch {
      return false
    }
  }
  const differs = NAMES.filter((name) => isValidGitRemoteName(name) !== gitTakes(name))
  // Git lets `a.` through as a folder name; Windows cannot make that folder.
  expect(differs).toEqual(['a.'])
})

it('refuses another remote’s name whatever its case', () => {
  expect(gitRemoteNameProblem('Origin', ['origin', 'fork'])).toBe('duplicate')
  expect(gitRemoteNameProblem(' ', [])).toBe('empty')
  expect(gitRemoteNameProblem('up stream', [])).toBe('invalid')
  expect(gitRemoteNameProblem('upstream', ['origin'])).toBeNull()
})
