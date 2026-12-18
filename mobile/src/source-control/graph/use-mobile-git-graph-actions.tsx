import { useCallback, useState } from 'react'
import type { GitHistoryItem } from '../../../../src/shared/git/history/git-history-types'
import { GIT_WRITE_RPC_RESPONSE_TIMEOUT_MS } from '../../../../src/shared/git/commands/git-write-rpc-timeout'
import { ActionSheetModal, type ActionSheetAction } from '../../components/sheets/ActionSheetModal'
import { ConfirmModal } from '../../components/sheets/ConfirmModal'
import { TextInputModal } from '../../components/sheets/TextInputModal'
import type { Translate } from '../../i18n/mobile-i18n'
import { useClipboardWriter } from '../../platform/clipboard/clipboard'
import { isMobileMethodUnavailableError } from '../../transport/rpc/mobile-method-unavailable'
import type { RpcClient } from '../../transport/rpc/rpc-client-contract'
import { openGitGraphCommitMenu } from './mobile-git-graph-commit-menu'
import { openGitGraphRefMenu } from './mobile-git-graph-ref-menu'
import { openGitGraphRemotes } from './mobile-git-graph-remotes-menu'
import type { Dialog, GitGraphMenuContext, Outcome } from './mobile-git-graph-menu-context'

export class GitGraphRequestError extends Error {
  constructor(
    message: string,
    readonly code?: string
  ) {
    super(message)
  }
}

type Params = {
  client: RpcClient | null
  worktreeId: string
  t: Translate
  currentRefId?: string
  worktreePathOf?: (refId: string) => string | undefined
  toast: (message: string) => void
  reload: () => void
  openCommit: (item: GitHistoryItem) => void
}

export function useMobileGitGraphActions({
  client,
  worktreeId,
  t,
  currentRefId,
  worktreePathOf,
  toast,
  reload,
  openCommit
}: Params) {
  const clipboard = useClipboardWriter()
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  const show = useCallback((next: Dialog) => {
    setDialog(next)
    setOpen(true)
  }, [])
  const close = useCallback(() => setOpen(false), [])

  const request = useCallback(
    async <T,>(method: string, params: Record<string, unknown> = {}, write = true): Promise<T> => {
      if (!client) {
        throw new GitGraphRequestError(t('common.waitingForHost', 'Waiting for host…'))
      }
      const response = await client.sendRequest(
        method,
        { worktree: `id:${worktreeId}`, ...params },
        write ? { responseTimeoutMs: GIT_WRITE_RPC_RESPONSE_TIMEOUT_MS } : undefined
      )
      if (!response.ok) {
        const code = response.error?.code
        const message = response.error?.message ?? ''
        throw new GitGraphRequestError(
          isMobileMethodUnavailableError(code, message)
            ? t(
                'sourceControl.gitGraph.hostTooOld',
                'Update Orca on your computer to use this Git Graph action.'
              )
            : message || t('sourceControl.gitGraph.actionFailed', 'Git action failed'),
          code
        )
      }
      return (response as { result: T }).result
    },
    [client, t, worktreeId]
  )

  const perform = useCallback(
    async (done: string, run: () => Promise<Outcome>) => {
      if (busy) {
        return
      }
      setBusy(true)
      try {
        const result = await run()
        if (result?.outcome === 'pending') {
          // A follow-up question took over; it reports its own outcome.
        } else if (result?.outcome === 'conflicted') {
          toast(
            t(
              'sourceControl.gitGraph.conflicted',
              'Stopped on conflicts. Resolve them in Source Control.'
            )
          )
        } else if (result?.outcome === 'refused') {
          toast(result.message || t('sourceControl.gitGraph.actionFailed', 'Git action failed'))
        } else if (result?.outcome === 'empty') {
          toast(t('sourceControl.gitGraph.nothingToApply', 'Nothing to apply; already there.'))
        } else {
          toast(done)
        }
      } catch (error) {
        toast(error instanceof Error ? error.message : String(error))
      } finally {
        setBusy(false)
        reload()
      }
    },
    [busy, reload, t, toast]
  )

  const operation = useCallback(
    (done: string, op: Record<string, unknown>) =>
      perform(done, () => request<Outcome>('git.graphOperation', { operation: op })),
    [perform, request]
  )

  const confirm = useCallback(
    (spec: Omit<Extract<Dialog, { kind: 'confirm' }>, 'kind'>) =>
      show({ kind: 'confirm', ...spec }),
    [show]
  )
  const ask = useCallback(
    (spec: Omit<Extract<Dialog, { kind: 'input' }>, 'kind'>) => show({ kind: 'input', ...spec }),
    [show]
  )
  const copy = useCallback(
    (text: string) =>
      void clipboard.writeText(text).then(
        () => toast(t('sourceControl.gitGraph.copied', 'Copied')),
        () => toast(t('sourceControl.gitGraph.copyFailed', 'Could not copy'))
      ),
    [clipboard, t, toast]
  )
  const item = (spec: ActionSheetAction): ActionSheetAction => ({
    closeBeforePress: true,
    disabled: busy || spec.disabled,
    ...spec
  })

  const ctx: GitGraphMenuContext = {
    t,
    item,
    show,
    confirm,
    ask,
    request,
    perform,
    operation,
    copy,
    toast,
    currentRefId,
    worktreePathOf,
    openCommit,
    openCommitMenu: (commit) => openGitGraphCommitMenu(ctx, commit),
    openRefMenu: (commit, ref) => openGitGraphRefMenu(ctx, commit, ref)
  }

  const findForkPoint = useCallback(
    async (after: string | null, older: boolean): Promise<string | null | undefined> => {
      try {
        const result = await request<{ commitId?: string | null }>(
          'git.graphQuery',
          { query: { kind: 'forkPoint', after, older } },
          false
        )
        return result?.commitId ?? null
      } catch (error) {
        toast(error instanceof Error ? error.message : String(error))
        return undefined
      }
    },
    [request, toast]
  )

  const dialogs = (
    <>
      <ActionSheetModal
        visible={open && dialog?.kind === 'menu'}
        title={dialog?.kind === 'menu' ? dialog.title : undefined}
        subtitle={dialog?.kind === 'menu' ? dialog.subtitle : undefined}
        centeredTitle
        groupDestructive
        actions={dialog?.kind === 'menu' ? dialog.actions : []}
        onClose={close}
      />
      <ConfirmModal
        visible={open && dialog?.kind === 'confirm'}
        title={dialog?.kind === 'confirm' ? dialog.title : ''}
        message={dialog?.kind === 'confirm' ? dialog.message : undefined}
        confirmLabel={dialog?.kind === 'confirm' ? dialog.confirmLabel : undefined}
        destructive={dialog?.kind === 'confirm' ? dialog.destructive : false}
        onConfirm={() => {
          const run = dialog?.kind === 'confirm' ? dialog.run : null
          close()
          run?.()
        }}
        onCancel={close}
      />
      <TextInputModal
        visible={open && dialog?.kind === 'input'}
        title={dialog?.kind === 'input' ? dialog.title : ''}
        message={dialog?.kind === 'input' ? dialog.message : undefined}
        placeholder={dialog?.kind === 'input' ? dialog.placeholder : undefined}
        defaultValue={dialog?.kind === 'input' ? (dialog.defaultValue ?? '') : ''}
        submitLabel={dialog?.kind === 'input' ? dialog.submitLabel : undefined}
        onSubmit={(value) => {
          const submit = dialog?.kind === 'input' ? dialog.onSubmit : null
          const trimmed = value.trim()
          close()
          if (trimmed) {
            // Let this sheet slide away before a follow-up sheet presents.
            setTimeout(() => submit?.(trimmed), 350)
          }
        }}
        onCancel={close}
      />
    </>
  )

  return {
    dialogs,
    busy,
    openCommitMenu: ctx.openCommitMenu,
    openRefMenu: ctx.openRefMenu,
    openRemotes: () => openGitGraphRemotes(ctx),
    showMenu: (title: string, menu: ActionSheetAction[]) =>
      show({ kind: 'menu', title, actions: menu }),
    fetchAll: () =>
      void operation(t('sourceControl.gitGraph.fetched', 'Fetched'), { kind: 'fetchAll' }),
    findForkPoint
  }
}
