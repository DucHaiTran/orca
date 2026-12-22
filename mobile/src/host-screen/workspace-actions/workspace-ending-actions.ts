import type { ActionSheetAction } from '../../components/sheets/ActionSheetModal'
import type { Translate } from '../../i18n/mobile-i18n'
import type { Worktree } from '../../worktree/workspace-list/workspace-list-types'
import type { HostScreenController } from '../use-host-screen-controller'

/** How the row leaves: the main folder only with its project, a lost folder only off the list, else for real. */
export function workspaceEndingActions(args: {
  row: Worktree
  isFolder: boolean
  removesProjects: boolean
  state: Pick<HostScreenController['state'], 'setConfirmDelete' | 'setConfirmRemoveProject'>
  t: Translate
}): ActionSheetAction[] {
  const { row, isFolder, removesProjects, state, t } = args
  // Git can't remove a primary checkout; older hosts omit the flag.
  if (row.isMainWorktree === true) {
    return removesProjects && !isFolder
      ? [
          {
            id: 'removeProject',
            group: 'end',
            label: t('hostScreen.projectRemoval.action', 'Remove project'),
            destructive: true,
            onPress: () =>
              state.setConfirmRemoveProject({
                repoId: row.repoId,
                name: row.repo,
                path: row.path,
                hostId: row.hostId
              })
          }
        ]
      : []
  }
  // Its drive may only be unplugged: neither delete nor forget it.
  if (row.missingFolder === 'unreachable') {
    return []
  }
  return [
    {
      id: 'delete',
      group: 'end',
      // Desktop's folder rows say Remove workspace: the folder stays on disk.
      label: isFolder
        ? t('hostScreen.deleteConfirm.removeTitle', 'Remove workspace')
        : row.missingFolder
          ? t('hostScreen.forgetConfirm.action', 'Remove from list')
          : t('common.delete', 'Delete'),
      destructive: true,
      onPress: () => state.setConfirmDelete(row)
    }
  ]
}
