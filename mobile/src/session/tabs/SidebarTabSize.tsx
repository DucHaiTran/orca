import { Text } from 'react-native'
import { useWorkspaceOnPairedHost } from '../../navigation/workspace-execution-host'
import { sessionSizeTarget } from '../../session-sizes/size-targets'
import { useSizeText } from '../../session-sizes/use-session-size'
import { useThemedStyles } from '../../theme/themed-styles'
import { agentPaneKeyOfTab } from '../menu/session-menu-operations'
import { sidebarRowStylesSheet } from './MobileSessionSidebarRow'
import type { MobileSessionTab } from './mobile-session-tabs'

/** An agent tab's transcript size at its row's end; nothing for other tabs or while unknown. */
export function SidebarTabSize({
  hostId,
  tab
}: {
  hostId: string | undefined
  tab: MobileSessionTab
}) {
  const styles = useThemedStyles(sidebarRowStylesSheet)
  const server = !useWorkspaceOnPairedHost()
  const turn = tab.type === 'terminal' ? tab.agentStatus?.stateStartedAt : undefined
  const size = useSizeText(sessionSizeTarget(hostId, agentPaneKeyOfTab(tab), server), turn)
  return size ? <Text style={styles.trailingMeta}>{size}</Text> : null
}
