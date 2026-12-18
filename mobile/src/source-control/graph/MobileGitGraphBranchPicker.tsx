import { useMemo } from 'react'
import { Cloud, GitBranch, Layers } from 'lucide-react-native'
import type { GitGraphBranch } from '../../../../src/shared/git/graph/git-graph-operation-types'
import { PickerModal, type PickerOption } from '../../components/sheets/PickerModal'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'
import type { MobileGitGraphBranches } from './use-mobile-git-graph-branches'
import { worktreeFolderName } from './use-mobile-git-graph-branches'

export const ALL_BRANCHES = '__all__'

/** The graph's branch filter: All branches, then local branches (current first), then remotes. */
export function MobileGitGraphBranchPicker({
  visible,
  branches,
  currentRefId,
  currentWorktreePath,
  filter,
  showRemotes,
  showWorktrees,
  onSelect,
  onClose
}: {
  visible: boolean
  branches: MobileGitGraphBranches | null
  currentRefId?: string
  currentWorktreePath?: string
  filter: string | null
  showRemotes: boolean
  showWorktrees: boolean
  onSelect: (filter: string | null) => void
  onClose: () => void
}) {
  const t = useMobileTranslation()
  const colors = useMobileColors()
  const options = useMemo(() => {
    const list = branches?.branches ?? []
    const local = list
      .filter((branch) => !branch.remote)
      .sort((a, b) =>
        a.id === currentRefId ? -1 : b.id === currentRefId ? 1 : a.name.localeCompare(b.name)
      )
    const remote = showRemotes ? list.filter((branch) => branch.remote) : []
    const subtitleOf = (branch: GitGraphBranch): string | undefined => {
      const parts: string[] = []
      if (branch.id === currentRefId) {
        parts.push(t('sourceControl.gitGraph.currentBranch', '● Current branch'))
      }
      if (showWorktrees && branch.worktreePath) {
        parts.push(
          branch.worktreePath === currentWorktreePath
            ? t('sourceControl.gitGraph.thisWorktree', 'This worktree')
            : t('sourceControl.gitGraph.inWorktree', 'Worktree: {{name}}', {
                name: worktreeFolderName(branch.worktreePath)
              })
        )
      }
      return parts.length > 0 ? parts.join(' · ') : undefined
    }
    const localSection = t('sourceControl.gitGraph.localBranches', 'Local branches')
    const remoteSection = t('sourceControl.gitGraph.remoteBranches', 'Remote branches')
    const all: PickerOption[] = [
      {
        value: ALL_BRANCHES,
        label: t('sourceControl.gitGraph.allBranches', 'All branches'),
        renderIcon: () => <Layers size={16} color={colors.textSecondary} />
      },
      ...local.map((branch): PickerOption => ({
        value: branch.id,
        label: branch.name,
        subtitle: subtitleOf(branch),
        section: localSection,
        renderIcon: () => (
          <GitBranch
            size={16}
            color={branch.id === currentRefId ? colors.accentBlue : colors.textSecondary}
          />
        )
      })),
      ...remote.map((branch): PickerOption => ({
        value: branch.id,
        label: branch.name,
        section: remoteSection,
        renderIcon: () => <Cloud size={16} color={colors.textSecondary} />
      }))
    ]
    return all
  }, [branches, colors, currentRefId, currentWorktreePath, showRemotes, showWorktrees, t])
  return (
    <PickerModal
      visible={visible}
      title={t('sourceControl.gitGraph.branchFilter', 'Show branch')}
      options={options}
      selected={filter ?? ALL_BRANCHES}
      searchable={options.length > 8}
      onSelect={(value) => onSelect(value === ALL_BRANCHES ? null : value)}
      onClose={onClose}
    />
  )
}
