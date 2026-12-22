import { useCallback } from 'react'
import { MOBILE_PROJECT_REMOVAL_RUNTIME_CAPABILITY } from '../../../../src/shared/remote-runtime/protocol/mobile-runtime-capabilities'
import type { ExecutionHostId } from '../../../../src/shared/execution-host/execution-host'
import { translate } from '../../i18n/mobile-i18n'
import { triggerError, triggerMediumImpact } from '../../platform/haptics/haptics'
import { bindDeferredRpcOperation, defineRpcOperation } from '../../transport/rpc/rpc-operation'
import { rpcResultVariant } from '../../transport/rpc/rpc-operation-result-reader'
import type { RpcClient } from '../../transport/rpc/rpc-client-contract'
import type { Worktree } from '../../worktree/workspace-list/workspace-list-types'
import { hostScreenUnreadReplySchema } from '../host-screen-reply-schema'

// The host stops the project's terminals before it answers.
const PROJECT_REMOVAL_TIMEOUT_MS = 60_000

const projectRemove = bindDeferredRpcOperation(
  defineRpcOperation({
    name: 'repo.remove',
    method: 'repo.rm',
    acceptance: 'require-result-or-throw-message',
    barrier: 'after-caller-barrier',
    read: rpcResultVariant('repo-removed', hostScreenUnreadReplySchema)
  })
)

const worktreeForget = bindDeferredRpcOperation(
  defineRpcOperation({
    name: 'worktree.forget',
    method: 'worktree.forget',
    acceptance: 'require-result-or-throw-message',
    barrier: 'after-caller-barrier',
    read: rpcResultVariant('worktree-forgotten', hostScreenUnreadReplySchema)
  })
)

/** A project the user asked to take off Orca, from its header or its main folder's row. */
export type ProjectRemovalTarget = {
  repoId: string
  name: string
  path: string
  hostId: ExecutionHostId | undefined
}

/** Older hosts refuse a phone's repo.rm and have no worktree.forget, so neither is offered there. */
export function hostRemovesProjects(capabilities: readonly string[]): boolean {
  return capabilities.includes(MOBILE_PROJECT_REMOVAL_RUNTIME_CAPABILITY)
}

export type ProjectRemovalImpact = { workspaces: number; terminals: number; busyAgents: number }

/** What closes with the project, counted from the rows the list already holds. */
export function projectRemovalImpact(
  target: Pick<ProjectRemovalTarget, 'repoId' | 'hostId'>,
  rows: readonly Worktree[]
): ProjectRemovalImpact {
  const impact: ProjectRemovalImpact = { workspaces: 0, terminals: 0, busyAgents: 0 }
  for (const row of rows) {
    if (row.repoId !== target.repoId || (target.hostId && row.hostId !== target.hostId)) {
      continue
    }
    impact.workspaces += 1
    // A terminal out of contact may still be running.
    impact.terminals += row.liveTerminalCount + (row.unverifiableTerminalCount ?? 0)
    impact.busyAgents += (row.agents ?? []).filter((agent) => agent.state !== 'done').length
  }
  return impact
}

export function useProjectRemoval(args: {
  clientForRow: (item: Pick<Worktree, 'hostId'>) => RpcClient | null
  fetchWorktrees: () => Promise<void>
  setActionError: (message: string) => void
}) {
  const { clientForRow, fetchWorktrees, setActionError } = args
  const run = useCallback(
    async (item: Pick<Worktree, 'hostId'>, ask: (client: RpcClient) => Promise<unknown>) => {
      const client = clientForRow(item)
      if (!client) {
        return
      }
      triggerMediumImpact()
      try {
        await ask(client)
      } catch (error) {
        triggerError()
        setActionError(
          error instanceof Error && error.message
            ? error.message
            : translate('hostScreen.projectRemoval.failed', 'Could not remove it. Try again.')
        )
      } finally {
        void fetchWorktrees()
      }
    },
    [clientForRow, fetchWorktrees, setActionError]
  )
  const handleRemoveProject = useCallback(
    (target: ProjectRemovalTarget) =>
      run(target, async (client) =>
        projectRemove.interpret(
          await projectRemove.request(
            client,
            { repo: `id:${target.repoId}` },
            { timeoutMs: PROJECT_REMOVAL_TIMEOUT_MS }
          )
        )
      ),
    [run]
  )
  const handleForgetWorktree = useCallback(
    (item: Worktree) =>
      run(item, async (client) =>
        worktreeForget.interpret(
          await worktreeForget.request(
            client,
            { worktree: `id:${item.worktreeId}` },
            { timeoutMs: PROJECT_REMOVAL_TIMEOUT_MS }
          )
        )
      ),
    [run]
  )
  return { handleRemoveProject, handleForgetWorktree }
}
