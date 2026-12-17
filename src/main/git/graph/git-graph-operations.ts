import type {
  GitGraphOperation,
  GitGraphQuery
} from '../../../shared/rpc-contract/source-control/git-graph-params'
import {
  findGitForkPoint,
  type GitGraphOperationResult,
  type GitGraphQueryResult,
  type GitGraphRemote
} from '../../../shared/git/graph/git-graph-operation-types'
import { addWslEnvKeys } from '../../../shared/shell/wsl/wsl-env'
import { readGitCommandFailureText } from '../../../shared/git/commands/git-command-failure-text'
import { gitExecFileAsync } from '../command-runner/git-exec-file'
import {
  gitOptionsForWorktree,
  type GitRuntimeOptions
} from '../command-runner/git-runtime-options'
import { gitEnvWithoutYesNoPrompt } from '../command-runner/git-environment/git-no-prompt-env'
import { runWithGitReadCacheInvalidation } from '../source-control/git-read-cache-invalidation'
import { withCheckoutLock } from '../worktrees/checkout/branch-switch'

type Run = (args: string[]) => Promise<{ stdout: string; stderr?: string }>

function nonInteractiveEnv(): NodeJS.ProcessEnv {
  // Orca has no TTY: keep Git's prepared merge message and never ask yes/no.
  const env: NodeJS.ProcessEnv = { ...(gitEnvWithoutYesNoPrompt().env ?? process.env) }
  env.GIT_EDITOR = 'true'
  if (process.platform === 'win32') {
    addWslEnvKeys(env, ['GIT_EDITOR'])
  }
  return env
}

function isConflict(error: unknown): boolean {
  return /CONFLICT|Resolve all conflicts|could not apply|fix conflicts/i.test(
    readGitCommandFailureText(error)
  )
}

function failure(error: unknown): Error {
  const text = readGitCommandFailureText(error).trim()
  return new Error(text || (error instanceof Error ? error.message : String(error)))
}

async function mutate(
  worktreePath: string,
  options: GitRuntimeOptions,
  args: string[],
  { lock = false, conflicts = false }: { lock?: boolean; conflicts?: boolean } = {}
): Promise<GitGraphOperationResult> {
  const run = async (): Promise<GitGraphOperationResult> => {
    try {
      const { stdout } = await runWithGitReadCacheInvalidation(() =>
        gitExecFileAsync(args, {
          ...gitOptionsForWorktree(worktreePath, options),
          env: nonInteractiveEnv()
        })
      )
      return { outcome: 'landed', message: stdout.trim() || undefined }
    } catch (error) {
      if (conflicts && isConflict(error)) {
        return { outcome: 'conflicted', message: readGitCommandFailureText(error).trim() }
      }
      throw failure(error)
    }
  }
  return lock ? withCheckoutLock(worktreePath, run) : run()
}

export async function runGitGraphOperation(
  worktreePath: string,
  operation: GitGraphOperation,
  options: GitRuntimeOptions = {}
): Promise<GitGraphOperationResult> {
  const m = (args: string[], flags?: { lock?: boolean; conflicts?: boolean }) =>
    mutate(worktreePath, options, args, flags)
  switch (operation.kind) {
    case 'reset':
      return m(['reset', `--${operation.mode}`, `${operation.commitId}^{commit}`, '--'], {
        lock: true
      })
    case 'merge':
      return m(
        [
          'merge',
          '--no-edit',
          ...(operation.noFastForward ? ['--no-ff'] : []),
          '--end-of-options',
          operation.ref
        ],
        { lock: true, conflicts: true }
      )
    case 'rebase':
      return m(['rebase', '--end-of-options', operation.ref], { lock: true, conflicts: true })
    case 'createTag':
      return m(
        operation.message?.trim()
          ? ['tag', '-a', '-m', operation.message, '--', operation.name, operation.commitId]
          : ['tag', '--', operation.name, operation.commitId]
      )
    case 'deleteTag':
      return m(['tag', '-d', '--', operation.name])
    case 'pushTag':
      return m(['push', '--end-of-options', operation.remote, `refs/tags/${operation.name}`])
    case 'deleteBranch':
      return m(['branch', operation.force ? '-D' : '-d', '--', operation.name])
    case 'deleteRemoteBranch':
      return m(['push', '--end-of-options', operation.remote, `:refs/heads/${operation.name}`])
    case 'renameBranch':
      return m(['branch', '-m', '--', operation.name, operation.newName])
    case 'fetchAll':
      return m(['fetch', '--all', ...(operation.prune === false ? [] : ['--prune'])])
    case 'addRemote':
      return m(['remote', 'add', '--', operation.name, operation.url])
    case 'setRemoteUrl':
      return m([
        'remote',
        'set-url',
        ...(operation.push ? ['--push'] : []),
        '--',
        operation.name,
        operation.url
      ])
    case 'renameRemote':
      // `git remote rename/remove` reject `--`; the schema already refuses names starting with -.
      return m(['remote', 'rename', operation.name, operation.newName])
    case 'removeRemote':
      return m(['remote', 'remove', operation.name])
  }
}

async function readRemotes(run: Run): Promise<GitGraphRemote[]> {
  const { stdout } = await run(['remote', '-v'])
  const byName = new Map<string, GitGraphRemote>()
  for (const line of stdout.split(/\r?\n/)) {
    const match = /^(\S+)\t(.+?) \((fetch|push)\)$/.exec(line)
    if (!match) {
      continue
    }
    const [, name, url, kind] = match as unknown as [string, string, string, string]
    const remote = byName.get(name) ?? { name, fetchUrl: '', pushUrl: '' }
    if (kind === 'fetch') {
      remote.fetchUrl = url
    } else {
      remote.pushUrl = url
    }
    byName.set(name, remote)
  }
  return [...byName.values()]
}

export async function runGitGraphQuery(
  worktreePath: string,
  query: GitGraphQuery,
  options: GitRuntimeOptions = {}
): Promise<GitGraphQueryResult> {
  const run: Run = (args) =>
    gitExecFileAsync(args, {
      ...gitOptionsForWorktree(worktreePath, options),
      maxBuffer: 256 * 1024 * 1024
    })
  if (query.kind === 'remotes') {
    return { kind: 'remotes', remotes: await readRemotes(run) }
  }
  const lines = (stdout: string) => stdout.split(/\r?\n/).filter((line) => line !== '')
  const [chain, graph] = await Promise.all([
    run(['rev-list', '--first-parent', 'HEAD', '--']).then(({ stdout }) => lines(stdout)),
    run(['rev-list', '--parents', '--branches', '--remotes', 'HEAD', '--']).then(({ stdout }) =>
      lines(stdout)
    )
  ])
  return {
    kind: 'forkPoint',
    commitId: findGitForkPoint(chain, graph, query.after ?? null, query.older !== false)
  }
}
