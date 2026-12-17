import type {
  GitGraphOperation,
  GitGraphQuery
} from '../../../../shared/rpc-contract/source-control/git-graph-params'
import {
  localGitOptionsForTarget,
  requireLocalRuntimeGitRoute,
  type RuntimeGitCommandHost
} from './runtime-git-command-target'

/** Git Graph actions and queries (reset, merge, rebase, tags, remotes, fork point) on the worktree's own host. */
export class RuntimeGitGraphCommands {
  constructor(private readonly host: RuntimeGitCommandHost) {}

  async runRuntimeGitGraphOperation(worktreeSelector: string, operation: GitGraphOperation) {
    const target = await this.host.resolveRuntimeGitTarget(worktreeSelector)
    requireLocalRuntimeGitRoute(target)
    const { runGitGraphOperation } = await import('../../../git/graph/git-graph-operations')
    return runGitGraphOperation(target.worktree.path, operation, {
      ...localGitOptionsForTarget(target),
      admissionTier: 'interactive'
    })
  }

  async runRuntimeGitGraphQuery(worktreeSelector: string, query: GitGraphQuery) {
    const target = await this.host.resolveRuntimeGitTarget(worktreeSelector)
    requireLocalRuntimeGitRoute(target)
    const { runGitGraphQuery } = await import('../../../git/graph/git-graph-operations')
    return runGitGraphQuery(target.worktree.path, query, {
      ...localGitOptionsForTarget(target),
      admissionTier: 'interactive'
    })
  }
}
