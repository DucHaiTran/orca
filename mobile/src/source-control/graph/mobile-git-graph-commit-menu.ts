import {
  ArrowDownToLine,
  Copy,
  Eye,
  GitBranch,
  GitBranchPlus,
  GitCommitHorizontal,
  RotateCcw,
  Tag,
  Undo2
} from 'lucide-react-native'
import type { GitHistoryItem } from '../../../../src/shared/git/history/git-history-types'
import type { ActionSheetAction } from '../../components/sheets/ActionSheetModal'
import { mobileGitRefKind } from './mobile-git-graph-model'
import {
  checkoutAction,
  mergeAndRebaseActions,
  refKindLabel,
  type GitGraphMenuContext,
  type Outcome
} from './mobile-git-graph-menu-context'

export function openGitGraphCommitMenu(ctx: GitGraphMenuContext, commit: GitHistoryItem) {
  const { t, item, confirm, ask, show, operation, perform, request, copy, openCommit } = ctx
  const resetMenu = (commit: GitHistoryItem) => {
    const short = commit.displayId ?? commit.id.slice(0, 7)
    const mode = (value: 'soft' | 'mixed' | 'hard', label: string, hint: string) =>
      item({
        id: value,
        label,
        hint,
        destructive: value === 'hard',
        onPress: () =>
          confirm({
            title: t('sourceControl.gitGraph.resetTitle', 'Reset current branch to {{hash}}?', {
              hash: short
            }),
            message:
              value === 'hard'
                ? t(
                    'sourceControl.gitGraph.resetHardMessage',
                    'Every uncommitted change and every commit after {{hash}} on this branch is discarded. This cannot be undone here.',
                    { hash: short }
                  )
                : hint,
            confirmLabel: label,
            destructive: true,
            run: () =>
              void operation(
                t('sourceControl.gitGraph.reset', 'Reset to {{hash}}', { hash: short }),
                { kind: 'reset', commitId: commit.id, mode: value }
              )
          })
      })
    show({
      kind: 'menu',
      title: t('sourceControl.gitGraph.resetMenuTitle', 'Reset to {{hash}}', { hash: short }),
      actions: [
        mode(
          'soft',
          t('sourceControl.gitGraph.resetSoft', 'Soft'),
          t('sourceControl.gitGraph.resetSoftHint', 'Keep changes staged')
        ),
        mode(
          'mixed',
          t('sourceControl.gitGraph.resetMixed', 'Mixed'),
          t('sourceControl.gitGraph.resetMixedHint', 'Keep changes, unstaged')
        ),
        mode(
          'hard',
          t('sourceControl.gitGraph.resetHard', 'Hard'),
          t('sourceControl.gitGraph.resetHardHint', 'Discard all changes')
        )
      ]
    })
  }

  const createBranch = (commit: GitHistoryItem, andCheckout: boolean) =>
    ask({
      title: andCheckout
        ? t('sourceControl.gitGraph.createBranchCheckoutTitle', 'New branch, checked out')
        : t('sourceControl.gitGraph.createBranchTitle', 'New branch'),
      message: t('sourceControl.gitGraph.createBranchMessage', 'Starts at {{hash}}', {
        hash: commit.displayId ?? commit.id.slice(0, 7)
      }),
      placeholder: 'feature/name',
      submitLabel: t('sourceControl.gitGraph.create', 'Create'),
      onSubmit: (name) =>
        void perform(
          t('sourceControl.gitGraph.branchCreated', 'Created {{name}}', { name }),
          async () => {
            const created = await request<Outcome>('git.createBranch', {
              name,
              startPoint: commit.id
            })
            if (andCheckout && created?.outcome !== 'refused') {
              await request('git.checkout', { branch: name })
            }
            return created
          }
        )
    })

  {
    const short = commit.displayId ?? commit.id.slice(0, 7)
    const actions: ActionSheetAction[] = [
      item({
        id: 'details',
        label: t('sourceControl.gitGraph.viewDetails', 'View details and changes'),
        icon: Eye,
        navigates: true,
        onPress: () => openCommit(commit)
      }),
      item({
        id: 'copy-hash',
        label: t('sourceControl.gitGraph.copyHash', 'Copy commit hash'),
        icon: Copy,
        closeBeforePress: false,
        group: 'copy',
        onPress: () => copy(commit.id)
      }),
      item({
        id: 'copy-subject',
        label: t('sourceControl.gitGraph.copySubject', 'Copy subject'),
        icon: Copy,
        closeBeforePress: false,
        group: 'copy',
        onPress: () => copy(commit.subject)
      }),
      ...(commit.references ?? []).map((ref) =>
        item({
          id: `ref:${ref.id}`,
          label: ref.name,
          hint: refKindLabel(mobileGitRefKind(ref), t),
          icon: mobileGitRefKind(ref) === 'tag' ? Tag : GitBranch,
          navigates: true,
          group: 'refs',
          onPress: () => ctx.openRefMenu(commit, ref)
        })
      ),
      item({
        id: 'checkout',
        label: t('sourceControl.gitGraph.checkoutCommit', 'Check out this commit'),
        icon: GitCommitHorizontal,
        group: 'branch',
        onPress: () =>
          confirm({
            title: t('sourceControl.gitGraph.checkoutCommitTitle', 'Check out {{hash}}?', {
              hash: short
            }),
            message: t(
              'sourceControl.gitGraph.checkoutCommitMessage',
              'The workspace leaves its branch (detached HEAD). Create a branch to keep new commits.'
            ),
            confirmLabel: t('sourceControl.gitGraph.checkout', 'Check out'),
            run: () => void checkoutAction(ctx, commit.id, true)
          })
      }),
      item({
        id: 'branch',
        label: t('sourceControl.gitGraph.createBranch', 'Create branch here…'),
        icon: GitBranchPlus,
        group: 'branch',
        onPress: () => createBranch(commit, false)
      }),
      item({
        id: 'branch-checkout',
        label: t('sourceControl.gitGraph.createBranchCheckout', 'Create branch and check out…'),
        icon: GitBranchPlus,
        group: 'branch',
        onPress: () => createBranch(commit, true)
      }),
      item({
        id: 'tag',
        label: t('sourceControl.gitGraph.createTag', 'Create tag here…'),
        icon: Tag,
        group: 'branch',
        onPress: () =>
          ask({
            title: t('sourceControl.gitGraph.createTagTitle', 'New tag'),
            message: t('sourceControl.gitGraph.createBranchMessage', 'Starts at {{hash}}', {
              hash: short
            }),
            placeholder: 'v1.0.0',
            submitLabel: t('sourceControl.gitGraph.create', 'Create'),
            onSubmit: (name) =>
              void operation(t('sourceControl.gitGraph.tagCreated', 'Tagged {{name}}', { name }), {
                kind: 'createTag',
                name,
                commitId: commit.id
              })
          })
      }),
      item({
        id: 'cherry-pick',
        label: t('sourceControl.gitGraph.cherryPick', 'Cherry-pick'),
        icon: ArrowDownToLine,
        group: 'apply',
        onPress: () =>
          confirm({
            title: t('sourceControl.gitGraph.cherryPickTitle', 'Cherry-pick {{hash}}?', {
              hash: short
            }),
            message: t(
              'sourceControl.gitGraph.cherryPickMessage',
              'Its changes are committed again on the checked-out branch.'
            ),
            confirmLabel: t('sourceControl.gitGraph.cherryPick', 'Cherry-pick'),
            run: () =>
              void perform(
                t('sourceControl.gitGraph.cherryPicked', 'Cherry-picked {{hash}}', { hash: short }),
                () => request<Outcome>('git.cherryPick', { commitId: commit.id })
              )
          })
      }),
      item({
        id: 'revert',
        label: t('sourceControl.gitGraph.revert', 'Revert'),
        icon: Undo2,
        group: 'apply',
        onPress: () =>
          confirm({
            title: t('sourceControl.gitGraph.revertTitle', 'Revert {{hash}}?', { hash: short }),
            message: t(
              'sourceControl.gitGraph.revertMessage',
              'A new commit undoing its changes is added to the checked-out branch.'
            ),
            confirmLabel: t('sourceControl.gitGraph.revert', 'Revert'),
            run: () =>
              void perform(
                t('sourceControl.gitGraph.reverted', 'Reverted {{hash}}', { hash: short }),
                () => request<Outcome>('git.revert', { commitId: commit.id })
              )
          })
      }),
      ...mergeAndRebaseActions(ctx, commit.id, short),
      item({
        id: 'reset',
        label: t('sourceControl.gitGraph.resetHere', 'Reset current branch here…'),
        icon: RotateCcw,
        destructive: true,
        navigates: true,
        onPress: () => resetMenu(commit)
      })
    ]
    show({ kind: 'menu', title: commit.subject || short, subtitle: short, actions })
  }
}
