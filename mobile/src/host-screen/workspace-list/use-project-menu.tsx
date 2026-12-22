import { HostCaption } from '../../host-descriptors/HostVersionText'
import { useCallback, useState } from 'react'
import { GitGraph, History } from 'lucide-react-native'
import { ActionSheetModal, type ActionSheetAction } from '../../components/sheets/ActionSheetModal'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { useCopyPathAction } from '../../platform/clipboard/use-copy-path-action'
import type { Section, Worktree } from '../../worktree/workspace-list/workspace-list-types'
import { useWorkspaceServer } from '../../worktree/execution-hosts/workspace-server'
import type { HostScreenController } from '../use-host-screen-controller'
import { hostRemovesProjects } from '../workspace-actions/project-removal'
import type { WorktreeQuickScreen } from '../workspace-actions/use-open-worktree-screen'

type ProjectMenu = { title: string; path: string; rootId?: string; repoId?: string }

/** A repo header's menu: Git Graph and Agent history from the root checkout, its path, and Remove project. */
export function useProjectMenu({
  rows,
  quickScreensOf,
  openScreen,
  controller
}: {
  rows: readonly Worktree[]
  quickScreensOf: (row: Worktree) => WorktreeQuickScreen[]
  openScreen: (row: Worktree, screen: WorktreeQuickScreen) => void
  controller: Pick<
    HostScreenController,
    'client' | 'connState' | 'hostCapabilities' | 'hostId' | 'state'
  >
}) {
  const t = useMobileTranslation()
  const copyPath = useCopyPathAction()
  const [menu, setMenu] = useState<ProjectMenu | null>(null)
  const openProjectMenu = useCallback(
    (title: string, path: string, rootId?: string, repoId?: string) =>
      setMenu({ title, path, rootId, repoId }),
    []
  )
  const root = menu?.rootId ? rows.find((row) => row.worktreeId === menu.rootId) : undefined
  const { client, connState, hostCapabilities, hostId, state } = controller
  const { server } = useWorkspaceServer({
    client,
    connState,
    desktopCapabilities: hostCapabilities,
    executionHost: root?.hostId
  })
  const removes = hostRemovesProjects(server?.gates.hostCapabilities ?? hostCapabilities)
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
  const removeProjectAction = (project: ProjectMenu, repoId: string): ActionSheetAction => ({
    id: 'removeProject',
    group: 'end',
    label: t('hostScreen.projectRemoval.action', 'Remove project'),
    destructive: true,
    closeBeforePress: true,
    onPress: () =>
      state.setConfirmRemoveProject({
        repoId,
        name: project.title,
        path: project.path,
        hostId: root?.hostId
      })
  })
  const actions: ActionSheetAction[] = [
    ...screenAction('gitGraph', t('recent.openGitGraph', 'Open Git Graph'), GitGraph),
    ...screenAction('agentHistory', t('recent.kind.agentHistory', 'Agent history'), History),
    ...copyPath(menu?.path, { onPress: () => setMenu(null) }),
    ...(menu?.repoId && removes ? [removeProjectAction(menu, menu.repoId)] : [])
  ]
  const element = (
    <ActionSheetModal
      visible={menu !== null}
      title={menu?.title}
      centeredTitle
      caption={hostId ? <HostCaption hostId={hostId} center /> : null}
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
