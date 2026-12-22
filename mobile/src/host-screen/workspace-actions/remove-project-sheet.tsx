import { useEffect, useState } from 'react'
import { Text } from 'react-native'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { useThemedStyles } from '../../theme/themed-styles'
import type { Worktree } from '../../worktree/workspace-list/workspace-list-types'
import { hostScreenStylesSheet } from '../host-screen-styles'
import { projectRemovalImpact, type ProjectRemovalTarget } from './project-removal'
import { SheetWarning } from './sheet-warning'
import { WorkspaceConfirmLayout } from './workspace-confirm-layout'

// The second button takes the first one's place, so a double tap must not press both.
const SECOND_ASK_ARMS_MS = 700

/** Remove project: says what leaves Orca and that the files stay; busy agents ask once more. */
export function RemoveProjectSheet({
  target,
  rows,
  onCancel,
  onRemove
}: {
  target: ProjectRemovalTarget
  rows: readonly Worktree[]
  onCancel: () => void
  onRemove: () => void
}) {
  const styles = useThemedStyles(hostScreenStylesSheet)
  const t = useMobileTranslation()
  const [askingAboutAgents, setAskingAboutAgents] = useState(false)
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    if (!askingAboutAgents) {
      return
    }
    const timer = setTimeout(() => setArmed(true), SECOND_ASK_ARMS_MS)
    return () => clearTimeout(timer)
  }, [askingAboutAgents])
  const { workspaces, terminals, busyAgents } = projectRemovalImpact(target, rows)
  const agentsLine = t(
    'hostScreen.projectRemoval.busyAgents',
    '{{count}} agents are still working or waiting for you. Removing the project stops them.',
    {
      count: busyAgents,
      defaultValue_one:
        '{{count}} agent is still working or waiting for you. Removing the project stops it.'
    }
  )
  if (askingAboutAgents && busyAgents > 0) {
    return (
      <WorkspaceConfirmLayout
        title={t('hostScreen.projectRemoval.stopAgentsTitle', 'Stop its agents and remove it?')}
        confirmLabel={t('hostScreen.projectRemoval.stopAndRemove', 'Stop and remove')}
        confirmDisabled={!armed}
        onCancel={onCancel}
        onConfirm={onRemove}
      >
        <SheetWarning text={agentsLine} />
      </WorkspaceConfirmLayout>
    )
  }
  return (
    <WorkspaceConfirmLayout
      title={t('hostScreen.projectRemoval.title', 'Remove project "{{name}}"?', {
        name: target.name
      })}
      confirmLabel={t('common.remove', 'Remove')}
      onCancel={onCancel}
      onConfirm={() => (busyAgents > 0 ? setAskingAboutAgents(true) : onRemove())}
    >
      <Text style={styles.confirmMessage}>
        {t(
          'hostScreen.projectRemoval.filesStay',
          'It only leaves Orca. The files stay on the computer.'
        )}
      </Text>
      <Text style={styles.confirmPath}>{target.path}</Text>
      <Text style={styles.confirmMessage}>
        {t('hostScreen.projectRemoval.workspaces', '{{count}} workspaces leave the list.', {
          count: workspaces,
          defaultValue_one: '{{count}} workspace leaves the list.'
        })}
      </Text>
      {terminals > 0 ? (
        <Text style={styles.confirmMessage}>
          {t('hostScreen.projectRemoval.terminals', '{{count}} open terminals close.', {
            count: terminals,
            defaultValue_one: '{{count}} open terminal closes.'
          })}
        </Text>
      ) : null}
      {busyAgents > 0 ? <SheetWarning text={agentsLine} /> : null}
    </WorkspaceConfirmLayout>
  )
}
