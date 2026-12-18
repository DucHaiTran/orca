import {
  ArrowUpFromLine,
  Copy,
  FolderInput,
  GitBranch,
  GitCommitHorizontal,
  Pencil,
  Trash2
} from 'lucide-react-native'
import type {
  GitHistoryItem,
  GitHistoryItemRef
} from '../../../../src/shared/git/history/git-history-types'
import type { ActionSheetAction } from '../../components/sheets/ActionSheetModal'
import { mobileGitRefKind, splitRemoteBranch } from './mobile-git-graph-model'
import {
  checkoutAction,
  mergeAndRebaseActions,
  refKindLabel,
  type GitGraphMenuContext,
  type Outcome
} from './mobile-git-graph-menu-context'

export function openGitGraphRefMenu(
  ctx: GitGraphMenuContext,
  commit: GitHistoryItem,
  ref: GitHistoryItemRef
) {
  const { t, item, confirm, ask, show, operation, perform, request, copy, currentRefId } = ctx
  {
    const kind = mobileGitRefKind(ref)
    const current = ref.id === currentRefId
    const actions: ActionSheetAction[] = []
    if (kind === 'local' && !current) {
      actions.push(
        item({
          id: 'checkout',
          label: t('sourceControl.gitGraph.checkoutBranch', 'Check out'),
          icon: GitBranch,
          onPress: () => void checkoutAction(ctx, ref.name, false)
        }),
        ...mergeAndRebaseActions(ctx, ref.name, ref.name)
      )
    }
    if (kind === 'remote') {
      const split = splitRemoteBranch(ref.name)
      if (split) {
        actions.push(
          item({
            id: 'checkout',
            label: t('sourceControl.gitGraph.checkoutRemote', 'Check out as local branch'),
            icon: GitBranch,
            onPress: () => void checkoutAction(ctx, split.branch, false)
          }),
          ...mergeAndRebaseActions(ctx, ref.name, ref.name),
          item({
            id: 'delete-remote',
            label: t('sourceControl.gitGraph.deleteRemoteBranch', 'Delete on {{remote}}', {
              remote: split.remote
            }),
            icon: Trash2,
            destructive: true,
            onPress: () =>
              confirm({
                title: t('sourceControl.gitGraph.deleteRemoteTitle', 'Delete {{name}}?', {
                  name: ref.name
                }),
                message: t(
                  'sourceControl.gitGraph.deleteRemoteMessage',
                  'The branch is deleted on the remote for everyone.'
                ),
                confirmLabel: t('sourceControl.gitGraph.delete', 'Delete'),
                destructive: true,
                run: () =>
                  void operation(
                    t('sourceControl.gitGraph.deleted', 'Deleted {{name}}', { name: ref.name }),
                    { kind: 'deleteRemoteBranch', remote: split.remote, name: split.branch }
                  )
              })
          })
        )
      }
    }
    if (kind === 'local') {
      actions.push(
        item({
          id: 'rename',
          label: t('sourceControl.gitGraph.renameBranch', 'Rename…'),
          icon: Pencil,
          onPress: () =>
            ask({
              title: t('sourceControl.gitGraph.renameBranchTitle', 'Rename branch'),
              defaultValue: ref.name,
              submitLabel: t('sourceControl.gitGraph.rename', 'Rename'),
              onSubmit: (newName) =>
                void operation(
                  t('sourceControl.gitGraph.renamed', 'Renamed to {{name}}', { name: newName }),
                  { kind: 'renameBranch', name: ref.name, newName }
                )
            })
        })
      )
      if (!current) {
        actions.push(
          item({
            id: 'delete',
            label: t('sourceControl.gitGraph.deleteBranch', 'Delete branch'),
            icon: Trash2,
            destructive: true,
            onPress: () =>
              confirm({
                title: t('sourceControl.gitGraph.deleteBranchTitle', 'Delete {{name}}?', {
                  name: ref.name
                }),
                message: t(
                  'sourceControl.gitGraph.deleteBranchMessage',
                  'Git refuses if the branch has commits that are not merged anywhere.'
                ),
                confirmLabel: t('sourceControl.gitGraph.delete', 'Delete'),
                destructive: true,
                run: () =>
                  void perform(
                    t('sourceControl.gitGraph.deleted', 'Deleted {{name}}', { name: ref.name }),
                    async () => {
                      try {
                        return await request<Outcome>('git.graphOperation', {
                          operation: { kind: 'deleteBranch', name: ref.name }
                        })
                      } catch (error) {
                        if (error instanceof Error && /not fully merged/i.test(error.message)) {
                          confirm({
                            title: t(
                              'sourceControl.gitGraph.forceDeleteTitle',
                              'Force delete {{name}}?',
                              {
                                name: ref.name
                              }
                            ),
                            message: t(
                              'sourceControl.gitGraph.forceDeleteMessage',
                              'It has commits that are not merged. Deleting it loses them.'
                            ),
                            confirmLabel: t('sourceControl.gitGraph.forceDelete', 'Force delete'),
                            destructive: true,
                            run: () =>
                              void operation(
                                t('sourceControl.gitGraph.deleted', 'Deleted {{name}}', {
                                  name: ref.name
                                }),
                                { kind: 'deleteBranch', name: ref.name, force: true }
                              )
                          })
                          return { outcome: 'pending' }
                        }
                        throw error
                      }
                    }
                  )
              })
          })
        )
      }
    }
    if (kind === 'tag') {
      actions.push(
        item({
          id: 'push-tag',
          label: t('sourceControl.gitGraph.pushTag', 'Push tag to origin'),
          icon: ArrowUpFromLine,
          onPress: () =>
            void operation(
              t('sourceControl.gitGraph.pushedTag', 'Pushed {{name}}', { name: ref.name }),
              {
                kind: 'pushTag',
                name: ref.name,
                remote: 'origin'
              }
            )
        }),
        item({
          id: 'delete-tag',
          label: t('sourceControl.gitGraph.deleteTag', 'Delete tag'),
          icon: Trash2,
          destructive: true,
          onPress: () =>
            confirm({
              title: t('sourceControl.gitGraph.deleteTagTitle', 'Delete tag {{name}}?', {
                name: ref.name
              }),
              message: t(
                'sourceControl.gitGraph.deleteTagMessage',
                'The tag is deleted locally; remotes keep their copy.'
              ),
              confirmLabel: t('sourceControl.gitGraph.delete', 'Delete'),
              destructive: true,
              run: () =>
                void operation(
                  t('sourceControl.gitGraph.deleted', 'Deleted {{name}}', { name: ref.name }),
                  { kind: 'deleteTag', name: ref.name }
                )
            })
        })
      )
    }
    actions.push(
      item({
        id: 'copy',
        label: t('sourceControl.gitGraph.copyName', 'Copy name'),
        icon: Copy,
        closeBeforePress: false,
        onPress: () => copy(ref.name)
      }),
      // The folder of the worktree that has this branch checked out.
      ...(ctx.worktreePathOf?.(ref.id)
        ? [
            item({
              id: 'copyPath',
              label: t('common.copyPath', 'Copy path'),
              icon: FolderInput,
              hint: ctx.worktreePathOf(ref.id),
              hintLines: 2,
              closeBeforePress: false,
              onPress: () => copy(ctx.worktreePathOf!(ref.id)!)
            })
          ]
        : []),
      item({
        id: 'commit',
        label: t('sourceControl.gitGraph.commitActions', 'Commit actions…'),
        icon: GitCommitHorizontal,
        navigates: true,
        onPress: () => ctx.openCommitMenu(commit)
      })
    )
    show({ kind: 'menu', title: ref.name, subtitle: refKindLabel(kind, t), actions })
  }
}
