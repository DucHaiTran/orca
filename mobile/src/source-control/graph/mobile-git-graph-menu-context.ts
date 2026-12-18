import { GitMerge, GitPullRequestArrow } from 'lucide-react-native'
import type {
  GitHistoryItem,
  GitHistoryItemRef
} from '../../../../src/shared/git/history/git-history-types'
import type { ActionSheetAction } from '../../components/sheets/ActionSheetModal'
import type { Translate } from '../../i18n/mobile-i18n'
import { mobileGitRefKind } from './mobile-git-graph-model'

export type Dialog =
  | { kind: 'menu'; title: string; subtitle?: string; actions: ActionSheetAction[] }
  | {
      kind: 'confirm'
      title: string
      message: string
      confirmLabel: string
      destructive?: boolean
      run: () => void
    }
  | {
      kind: 'input'
      title: string
      message?: string
      placeholder?: string
      defaultValue?: string
      submitLabel: string
      onSubmit: (value: string) => void
    }

export type Outcome = { outcome?: string; message?: string } | null | undefined

export class GitGraphRequestError extends Error {
  constructor(
    message: string,
    readonly code?: string
  ) {
    super(message)
  }
}

export type GitGraphMenuContext = {
  t: Translate
  item: (spec: ActionSheetAction) => ActionSheetAction
  show: (next: Dialog) => void
  confirm: (spec: Omit<Extract<Dialog, { kind: 'confirm' }>, 'kind'>) => void
  ask: (spec: Omit<Extract<Dialog, { kind: 'input' }>, 'kind'>) => void
  request: <T>(method: string, params?: Record<string, unknown>, write?: boolean) => Promise<T>
  perform: (done: string, run: () => Promise<Outcome>) => Promise<void>
  operation: (done: string, op: Record<string, unknown>) => Promise<void>
  copy: (text: string) => void
  toast: (message: string) => void
  currentRefId?: string
  /** The worktree folder a branch is checked out in, if any. */
  worktreePathOf?: (refId: string) => string | undefined
  openCommit: (item: GitHistoryItem) => void
  openCommitMenu: (commit: GitHistoryItem) => void
  openRefMenu: (commit: GitHistoryItem, ref: GitHistoryItemRef) => void
}

export function checkoutAction(ctx: GitGraphMenuContext, target: string, detached: boolean) {
  const { t, perform, request } = ctx
  return perform(
    t('sourceControl.gitGraph.checkedOut', 'Checked out {{name}}', { name: target }),
    () => request('git.checkout', { branch: target, detached })
  )
}

export function mergeAndRebaseActions(
  ctx: GitGraphMenuContext,
  ref: string,
  label: string
): ActionSheetAction[] {
  const { t, item, confirm, operation } = ctx
  return [
    item({
      id: 'merge',
      label: t('sourceControl.gitGraph.merge', 'Merge into current branch'),
      icon: GitMerge,
      group: 'integrate',
      onPress: () =>
        confirm({
          title: t('sourceControl.gitGraph.mergeTitle', 'Merge {{name}}?', { name: label }),
          message: t(
            'sourceControl.gitGraph.mergeMessage',
            'Git merges it into the checked-out branch. Conflicts stop the merge for you to resolve.'
          ),
          confirmLabel: t('sourceControl.gitGraph.mergeConfirm', 'Merge'),
          run: () =>
            void operation(t('sourceControl.gitGraph.merged', 'Merged {{name}}', { name: label }), {
              kind: 'merge',
              ref
            })
        })
    }),
    item({
      id: 'rebase',
      label: t('sourceControl.gitGraph.rebase', 'Rebase current branch onto this'),
      icon: GitPullRequestArrow,
      group: 'integrate',
      onPress: () =>
        confirm({
          title: t('sourceControl.gitGraph.rebaseTitle', 'Rebase onto {{name}}?', { name: label }),
          message: t(
            'sourceControl.gitGraph.rebaseMessage',
            'This rewrites the checked-out branch’s commits on top of it. Pushed commits will need a force push.'
          ),
          confirmLabel: t('sourceControl.gitGraph.rebaseConfirm', 'Rebase'),
          destructive: true,
          run: () =>
            void operation(
              t('sourceControl.gitGraph.rebased', 'Rebased onto {{name}}', { name: label }),
              {
                kind: 'rebase',
                ref
              }
            )
        })
    })
  ]
}

export function refKindLabel(kind: ReturnType<typeof mobileGitRefKind>, t: Translate): string {
  switch (kind) {
    case 'local':
      return t('sourceControl.gitGraph.kindLocal', 'Local branch')
    case 'remote':
      return t('sourceControl.gitGraph.kindRemote', 'Remote branch')
    case 'tag':
      return t('sourceControl.gitGraph.kindTag', 'Tag')
    default:
      return t('sourceControl.gitGraph.kindRef', 'Reference')
  }
}
