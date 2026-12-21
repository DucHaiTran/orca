import { useCallback, useState } from 'react'
import { GitGraph, History } from 'lucide-react-native'
import { ActionSheetModal, type ActionSheetAction } from '../../components/sheets/ActionSheetModal'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { useCopyPathAction } from '../../platform/clipboard/use-copy-path-action'
import type { Section, Worktree } from '../../worktree/workspace-list/workspace-list-types'
import type { WorktreeQuickScreen } from '../workspace-actions/use-open-worktree-screen'

type ProjectMenu = { title: string; path: string; rootId?: string }

/** A repo header's menu: its Git Graph and Agent history from the root checkout, and its path. */
export function useProjectMenu({
  rows,
  quickScreensOf,
  openScreen
}: {
  rows: readonly Worktree[]
  quickScreensOf: (row: Worktree) => WorktreeQuickScreen[]
  openScreen: (row: Worktree, screen: WorktreeQuickScreen) => void
}) {
  const t = useMobileTranslation()
  const copyPath = useCopyPathAction()
  const [menu, setMenu] = useState<ProjectMenu | null>(null)
  const openProjectMenu = useCallback(
    (title: string, path: string, rootId?: string) => setMenu({ title, path, rootId }),
    []
  )
  const root = menu?.rootId ? rows.find((row) => row.worktreeId === menu.rootId) : undefined
  const screens = root ? quickScreensOf(root) : []
  const screenAction = (
    screen: WorktreeQuickScreen,
    label: string,
    icon: ActionSheetAction['icon']
  ): ActionSheetAction[] =>
    root && screens.includes(screen)
      ? [
          {
            id: screen,
            label,
            icon,
            closeBeforePress: true,
            onPress: () => openScreen(root, screen)
          }
        ]
      : []
  const actions: ActionSheetAction[] = [
    ...screenAction('gitGraph', t('recent.openGitGraph', 'Open Git Graph'), GitGraph),
    ...screenAction('agentHistory', t('recent.kind.agentHistory', 'Agent history'), History),
    ...copyPath(menu?.path, { onPress: () => setMenu(null) })
  ]
  const element = (
    <ActionSheetModal
      visible={menu !== null}
      title={menu?.title}
      centeredTitle
      actions={actions}
      onClose={() => setMenu(null)}
    />
  )
  return { openProjectMenu, element }
}

/** A repo section's root checkout, where its Git Graph opens on the main branch. */
export function sectionRootId(section: Section): string | undefined {
  const rows = section.data.map((item) => item.row).filter((row) => !row.botHome)
  return (rows.find((row) => row.isMainWorktree) ?? rows[0])?.worktreeId
}
