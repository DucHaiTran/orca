import { Text } from 'react-native'
import type { ExecutionHostId } from '../../../../src/shared/execution-host/execution-host'
import { folderIdOfSelector } from '../../../../src/shared/workspace/identity/workspace-scope'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import type { RpcClient } from '../../transport/rpc/rpc-client-contract'
import type { Worktree } from '../../worktree/workspace-list/workspace-list-types'
import { hostScreenStylesSheet } from '../host-screen-styles'
import { useWorkspaceDeleteLoss, type WorkspaceDeleteLoss } from './workspace-delete-loss'
import { useThemedStyles } from '../../theme/themed-styles'
import { SheetWarning } from './sheet-warning'
import { WorkspaceConfirmLayout } from './workspace-confirm-layout'

type Translate = ReturnType<typeof useMobileTranslation>

/** Desktop's loss line: what deleting this worktree throws away, or null when nothing is at risk. */
function lossLine(loss: WorkspaceDeleteLoss, t: Translate): string | null {
  if (loss.kind !== 'known') {
    return null
  }
  const changes =
    loss.changeCount > 0
      ? t('hostScreen.deleteConfirm.changes', '{{count}} uncommitted changes', {
          count: loss.changeCount,
          defaultValue_one: '{{count}} uncommitted change'
        })
      : null
  const ignored = (loss.ignoredFiles?.count ?? 0) > 0
  if (changes && ignored) {
    return t(
      'hostScreen.deleteConfirm.changesAndIgnoredLost',
      '{{what}} and ignored files will be lost',
      {
        what: changes
      }
    )
  }
  if (changes) {
    return t('hostScreen.deleteConfirm.lost', '{{what}} will be lost', { what: changes })
  }
  return ignored ? t('hostScreen.deleteConfirm.ignoredLost', 'Ignored files will be lost') : null
}

function lossDetail(loss: WorkspaceDeleteLoss, t: Translate): string | null {
  if (loss.kind === 'checking') {
    return t('hostScreen.deleteConfirm.checking', 'Checking for changes…')
  }
  const files = loss.kind === 'known' ? loss.ignoredFiles : null
  if (!files || files.samplePaths.length === 0) {
    // A scan cut short by a time, size or git limit leaves the rest unknown, never safe.
    return files?.complete === false
      ? t('hostScreen.deleteConfirm.ignoredUnchecked', 'Ignored files could not be fully checked')
      : null
  }
  const names = files.samplePaths.join(', ')
  const more = files.count - files.samplePaths.length
  if (!files.complete) {
    return t('hostScreen.deleteConfirm.ignoredNamesMore', '{{names}} and more', { names })
  }
  return more > 0
    ? t('hostScreen.deleteConfirm.ignoredNamesCount', '{{names}} +{{value0}}', {
        names,
        value0: more
      })
    : names
}

/** The delete confirm. Only a worktree still on disk loses files, and it says which folder and what is at risk;
 *  a folder row, or one whose folder is already gone, only leaves Orca. */
export function WorkspaceDeleteConfirmSheet(props: {
  row: Worktree
  hostId: string
  rowClient: RpcClient | null
  routeHost: ExecutionHostId | undefined
  onCancel: () => void
  onDelete: () => void
}) {
  const styles = useThemedStyles(hostScreenStylesSheet)
  const { row, onCancel, onDelete } = props
  const t = useMobileTranslation()
  const loss = useWorkspaceDeleteLoss(props)
  const name = row.displayName || row.repo
  const isFolder = folderIdOfSelector(row.worktreeId) !== undefined
  if (row.missingFolder) {
    return (
      <WorkspaceConfirmLayout
        title={t('hostScreen.forgetConfirm.title', 'Remove "{{name}}" from the list?', { name })}
        confirmLabel={t('common.remove', 'Remove')}
        onCancel={onCancel}
        onConfirm={onDelete}
      >
        <Text style={styles.confirmMessage}>
          {row.missingFolder === 'project'
            ? t(
                'hostScreen.forgetConfirm.projectGone',
                "Its project's folder was not found. This workspace's own folder stays on disk."
              )
            : t(
                'hostScreen.forgetConfirm.folderGone',
                'Its folder was not found. Nothing on disk is deleted.'
              )}
        </Text>
        <Text style={styles.confirmPath}>{row.path}</Text>
      </WorkspaceConfirmLayout>
    )
  }
  const branch = row.branch.replace(/^refs\/heads\//, '')
  const line = lossLine(loss, t)
  const detail = lossDetail(loss, t)
  return (
    <WorkspaceConfirmLayout
      title={
        isFolder
          ? t('hostScreen.deleteConfirm.removeTitle', 'Remove workspace')
          : t('hostScreen.deleteConfirm.deleteTitle', 'Delete "{{name}}" from disk?', { name })
      }
      confirmLabel={isFolder ? t('common.remove', 'Remove') : t('common.delete', 'Delete')}
      onCancel={onCancel}
      onConfirm={onDelete}
    >
      <Text style={styles.confirmMessage}>
        {isFolder
          ? t(
              'hostScreen.deleteConfirm.removeFolderMessage',
              'Remove "{{name}}" from Orca? The folder on disk is kept.',
              { name }
            )
          : t(
              'hostScreen.deleteConfirm.deletesFolder',
              'This folder and everything in it is deleted from the computer:'
            )}
      </Text>
      {isFolder ? null : <Text style={styles.confirmPath}>{row.path}</Text>}
      {!isFolder && branch && branch !== name ? (
        <Text style={styles.confirmDetail}>
          {t('hostScreen.deleteConfirm.branch', 'Branch: {{branch}}', { branch })}
        </Text>
      ) : null}
      {row.recipeEnvironment ? (
        <Text style={styles.confirmMessage}>
          {row.recipeEnvironment.destroys === false
            ? t(
                'hostScreen.hostScreenOverlays.deleteKeepsEnvironment',
                'The environment "{{environment}}" that Orca created for it keeps running: its recipe has no destroy step.',
                { environment: row.recipeEnvironment.name }
              )
            : t(
                'hostScreen.hostScreenOverlays.deleteDestroysEnvironment',
                'This also destroys the environment "{{environment}}" that Orca created for it, with any uncommitted work and running terminals on it.',
                { environment: row.recipeEnvironment.name }
              )}
        </Text>
      ) : null}
      {line ? (
        <SheetWarning text={line} detail={detail} />
      ) : loss.kind === 'unchecked' ? (
        <SheetWarning
          text={t(
            'hostScreen.deleteConfirm.uncheckedRisk',
            'Changes could not be checked. Uncommitted work may be lost.'
          )}
        />
      ) : detail ? (
        <Text style={styles.confirmDetail} numberOfLines={2}>
          {detail}
        </Text>
      ) : null}
    </WorkspaceConfirmLayout>
  )
}
