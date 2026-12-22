import { HostCaption } from '../host-descriptors/HostVersionText'
import { useRef, useState } from 'react'
import { Pressable, Text, View, type HostInstance } from 'react-native'
import {
  CalendarClock,
  ChevronLeft,
  Link,
  List,
  MoreHorizontal,
  PanelLeftClose,
  RefreshCw,
  Server,
  SquareTerminal,
  UserCircle
} from 'lucide-react-native'
import type { ActionSheetAction } from '../components/sheets/ActionSheetModal'
import { hostDiagnosticsAction, hostEditAction } from '../host-list-action-sheet-actions'
import { NavBar, NavBarSubtitleText } from '../components/nav-bar/NavBar'
import { NavBarButton } from '../components/nav-bar/NavBarButton'
import { PullDownMenu } from '../components/nav-bar/PullDownMenu'
import { StatusDot } from '../components/feedback/StatusDot'
import { useMobileTranslation, useMobileUiLocale } from '../i18n/use-mobile-translation'
import { useRefreshHint } from '../query/refresh-hint'
import { requestSessionLinesReload } from './workspace-list/session-line-facts-store'
import { layout, pressedStyle, spacing, type } from '../theme/mobile-theme'
import { triggerSelection } from '../platform/haptics/haptics'
import { themedStyleSheet, useThemedStyles } from '../theme/themed-styles'
import { useCalmConnectionState } from '../transport/connection/calm-connection-state'
import {
  isConnectionOutage,
  verdictDisplayLabel,
  type ConnectionVerdict
} from '../transport/connection/connection-health'
import { useHostOfflineBanner } from '../components/host-connection/HostOfflineBanner'
import { formatOfflineAsOfTime } from '../components/host-connection/offline-as-of-time'
import { useOfflineHosts } from '../navigation/recent/host-offline-status'
import type { HostScreenController } from './use-host-screen-controller'
import { HostSharedLinksSheet } from './host-shared-links-sheet'
import { LOCAL_EXECUTION_HOST_ID } from '../../../src/shared/execution-host/execution-host'
import { MCP_SERVERS_RUNTIME_CAPABILITY } from '../../../src/shared/mcp-servers/mcp-servers'
import { useRouteCapability } from '../worktree/execution-hosts/use-route-capability'

function isErrorVerdict(v: ConnectionVerdict): boolean {
  return isConnectionOutage(v) || v.kind === 'auth-failed'
}

/** The computer's status: a short line under the bar title and, offline, a full-width line below
 *  the bar that says since when and offers Reconnect. */
export function HostConnectionStatus({
  controller,
  inLine = false
}: {
  controller: HostScreenController
  /** The full-width line, which has room for the whole sentence and Reconnect. */
  inLine?: boolean
}) {
  const styles = useThemedStyles(stylesSheet)
  const t = useMobileTranslation()
  const uiLocale = useMobileUiLocale()
  const { client, catalog, connectionVerdict, connState, hostDisplay, lastConnectedAt } = controller
  // Why: a drop healed in a few seconds must not flash the host dot amber.
  const presentedConnState = useCalmConnectionState(connState, lastConnectedAt)
  const calmed = presentedConnState !== connState && !isErrorVerdict(connectionVerdict)
  const outage = isConnectionOutage(connectionVerdict)
  // When the shown rows were last live: the drop this document saw, else when they were read.
  const offlineAsOf =
    useHostOfflineBanner({
      client,
      connState,
      lastConnectedAt,
      outage,
      forceReconnect: null,
      hasData: true,
      asOf: catalog.readAt
    })?.asOf ?? null
  // The app's own clock on this drop, so Recent and this page name the same time.
  const appOfflineSince = useOfflineHosts()[controller.hostId]?.since ?? null
  // A relay's own reason (sign in, computer off) says more than a time.
  const offlineSince =
    outage && !connectionVerdict.detail && offlineAsOf !== null
      ? t('hostScreen.hostScreenHeader.offlineSince', 'Offline since {{time}}', {
          time: formatOfflineAsOfTime(appOfflineSince ?? offlineAsOf, t, uiLocale)
        })
      : null
  const statusText =
    offlineSince !== null
      ? outage && connectionVerdict.hint
        ? verdictDisplayLabel({ ...connectionVerdict, label: offlineSince }, t)
        : offlineSince
      : connectionVerdict.kind === 'auth-failed'
        ? t('hostScreen.hostScreenHeader.notConnected', 'Not connected')
        : isErrorVerdict(connectionVerdict)
          ? verdictDisplayLabel(connectionVerdict, t)
          : presentedConnState === 'connected'
            ? (hostDisplay.machineLine ??
              hostDisplay.descriptorLine ??
              t('connection.connectionHealth.connected', 'Connected'))
            : connectionVerdict.label
  // The line under the bar says it in full, with Reconnect; the title keeps one short word.
  const { reconnect } = controller
  const lineShown = outage && reconnect !== null && hasShownRows(controller)
  if (inLine) {
    return lineShown ? (
      <View style={styles.line} accessibilityLiveRegion="polite">
        <Text style={styles.lineText}>{statusText}</Text>
        <Pressable
          style={({ pressed }) => [styles.reconnect, pressed && pressedStyle]}
          onPress={() => {
            triggerSelection()
            reconnect()
          }}
          accessibilityRole="button"
        >
          <Text style={styles.reconnectText}>
            {t('hostScreen.hostScreenHeader.reconnect', 'Reconnect')}
          </Text>
        </Pressable>
      </View>
    ) : null
  }
  return (
    <>
      {calmed ? (
        <StatusDot state={presentedConnState} />
      ) : (
        <StatusDot state={connState} verdict={connectionVerdict} />
      )}
      <NavBarSubtitleText>
        {lineShown ? t('recent.computer.offline', 'Offline') : statusText}
      </NavBarSubtitleText>
    </>
  )
}

// A list with nothing to show offers Reconnect in its own body instead.
function hasShownRows(controller: HostScreenController): boolean {
  return controller.feed
    ? controller.sectionsResult.sections.length > 0
    : controller.displayWorktrees.length > 0
}

export function HostScreenHeader({ controller }: { controller: HostScreenController }) {
  const t = useMobileTranslation()
  const {
    actions,
    connState,
    embedded,
    floatingWorkspaceEnabled,
    hidden,
    hostId,
    hostDisplay,
    onHideSidebar,
    router
  } = controller
  const moreRef = useRef<HostInstance>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [sharedLinksOpen, setSharedLinksOpen] = useState(false)
  if (hidden && (menuOpen || sharedLinksOpen)) {
    setMenuOpen(false)
    setSharedLinksOpen(false)
  }
  // The computer's own bot links, once it lists bots; a server's live under that server's account.
  const listsBots = controller.bots.some(
    (entry) => entry.kind === 'listed' && entry.hostId === LOCAL_EXECUTION_HOST_ID
  )
  const showRefreshLine = useRefreshHint(controller.catalog.revalidating)
  const disconnected = connState !== 'connected'
  // Only on a host that serves MCP servers; a host that hasn't answered yet lists nothing.
  const mcpServers = useRouteCapability(MCP_SERVERS_RUNTIME_CAPABILITY)
  const hostPath = `/h/${encodeURIComponent(hostId)}`

  const navigationGroup: ActionSheetAction[] = [
    {
      id: 'refresh',
      label: t('hostScreen.hostScreenHeader.refresh', 'Refresh'),
      icon: RefreshCw,
      disabled: disconnected,
      closeBeforePress: true,
      onPress: () => {
        requestSessionLinesReload()
        void controller.catalog.fetchWorktrees()
      }
    },
    {
      id: 'tasks',
      label: t('hostScreen.hostScreenHeader.tasks', 'Tasks'),
      icon: List,
      disabled: disconnected,
      closeBeforePress: true,
      onPress: () => actions.navigateFromHostList(`${hostPath}/tasks`)
    },
    {
      id: 'automations',
      label: t('hostScreen.hostScreenHeader.automations', 'Automations'),
      icon: CalendarClock,
      disabled: disconnected,
      closeBeforePress: true,
      onPress: () => actions.navigateFromHostList(`${hostPath}/automations`)
    },
    {
      id: 'accounts',
      label: t('hostScreen.hostScreenHeader.accounts', 'Accounts'),
      icon: UserCircle,
      disabled: disconnected,
      closeBeforePress: true,
      onPress: () => actions.navigateFromHostList(`${hostPath}/accounts`)
    },
    ...(mcpServers
      ? [
          {
            id: 'mcp-servers',
            label: t('hostScreen.hostScreenHeader.mcpServers', 'MCP servers'),
            icon: Server,
            disabled: disconnected,
            closeBeforePress: true,
            onPress: () => actions.navigateFromHostList(`${hostPath}/mcp`)
          }
        ]
      : []),
    ...(listsBots
      ? [
          {
            id: 'shared-links',
            label: t('hostScreen.hostScreenHeader.sharedLinks', 'Shared links'),
            icon: Link,
            disabled: disconnected,
            closeBeforePress: true,
            onPress: () => setSharedLinksOpen(true)
          }
        ]
      : []),
    ...(floatingWorkspaceEnabled
      ? [
          {
            id: 'floating-workspace',
            label: t('hostScreen.hostScreenHeader.floatingWorkspace', 'Floating workspace'),
            icon: SquareTerminal,
            disabled: disconnected,
            closeBeforePress: true,
            onPress: actions.openFloatingWorkspace
          }
        ]
      : [])
  ]
  // Unlike the screens above, these work on the saved host, so they stay offered while disconnected.
  const hostGroup: ActionSheetAction[] = [
    hostEditAction(() => actions.navigateFromHostList(`${hostPath}/edit`), t),
    hostDiagnosticsAction(() => router.push({ pathname: '/connection-log', params: { hostId } }), t)
  ]
  return (
    <>
      <NavBar
        leading={
          <>
            <NavBarButton
              icon={ChevronLeft}
              accessibilityLabel={t('common.back', 'Back')}
              onPress={actions.leaveHost}
            />
            {embedded && onHideSidebar ? (
              <NavBarButton
                icon={PanelLeftClose}
                accessibilityLabel={t('hostScreen.hostScreenHeader.hideSidebar', 'Hide sidebar')}
                onPress={onHideSidebar}
              />
            ) : null}
          </>
        }
        title={hostDisplay.title}
        subtitle={<HostConnectionStatus controller={controller} />}
        refreshing={showRefreshLine}
        trailing={
          <NavBarButton
            ref={moreRef}
            icon={MoreHorizontal}
            accessibilityLabel={t('hostScreen.hostScreenHeader.moreActions', 'More actions')}
            onPress={() => setMenuOpen(true)}
            active={menuOpen}
          />
        }
      />
      <HostConnectionStatus controller={controller} inLine />
      {!hidden ? (
        <PullDownMenu
          visible={menuOpen}
          anchorRef={moreRef}
          header={<HostCaption hostId={hostId} />}
          groups={[navigationGroup, hostGroup]}
          onClose={() => setMenuOpen(false)}
        />
      ) : null}
      {listsBots ? (
        <HostSharedLinksSheet
          controller={controller}
          visible={sharedLinksOpen}
          onClose={() => setSharedLinksOpen(false)}
        />
      ) : null}
    </>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: layout.screenInset
  },
  lineText: {
    ...type.navSubtitle,
    flex: 1,
    minWidth: 0,
    paddingVertical: spacing.sm,
    color: colors.textSecondary
  },
  reconnect: {
    minHeight: 44,
    flexShrink: 0,
    paddingHorizontal: layout.screenInset,
    justifyContent: 'center'
  },
  reconnectText: {
    ...type.buttonCompact,
    color: colors.accentBlue
  }
}))
