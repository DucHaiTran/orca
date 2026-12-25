import { HostCaption } from '../host-descriptors/HostVersionText'
import { useEffect, useState, type RefObject } from 'react'
import { useCopyPathAction } from '../platform/clipboard/use-copy-path-action'
import { useHostUpdateToast } from '../host-update-notice/HostUpdateNotice'
import type { HostInstance } from 'react-native'
import {
  Columns2,
  Copy,
  FileText,
  GitGraph,
  Keyboard,
  Pencil,
  RefreshCw,
  RotateCw,
  SquareChevronRight
} from 'lucide-react-native'
import { MobileAgentSessionHistoryIcon } from '../agent-history/MobileAgentSessionHistoryIcon'
import { ItemsIcon, ItemsNeedYouIcon } from '../components/icons/ItemsIcons'
import type { ActionSheetAction } from '../components/sheets/ActionSheetModal'
import { PullDownMenu } from '../components/nav-bar/PullDownMenu'
import { useMobileColors } from '../theme/use-mobile-color-scheme'
import { useMobileTranslation } from '../i18n/use-mobile-translation'
import { useMobileBrowserProfiles } from '../browser/tab-navigation/use-mobile-browser-profiles'
import { browserSessionProfileLabel } from '../../../src/shared/browser/profiles/browser-session-profile-label'
import type { MobileSessionController } from './use-mobile-session-controller'
import { getMobileNativeChatCliForkActions } from './native-chat/history/mobile-native-chat-cli-fork'
import {
  getMobileTerminalChatContinuationActions,
  resolveMobileTerminalChatContinuation
} from './native-chat/history/mobile-terminal-chat-continuation-actions'
import { continueMobileTerminalInChat } from './mobile-terminal-chat-continuation'
import { useWorkspaceOnPairedHost } from '../navigation/workspace-execution-host'
import { isTerminalPhoneDisplayMode } from '../terminal/session/pane-layout/terminal-phone-display-mode'
import { getMobileTerminalActionSheetActions } from '../terminal/session/tab-actions/mobile-terminal-action-sheet-actions'
import { useMobileWorkerKeepOpenActions, workerSubjectOf } from './tabs/mobile-worker-auto-close'
import type { MobileSessionTab } from './tabs/mobile-session-tabs'
import { mobileSessionSheetActions } from './details/mobile-session-sheet-actions'
import {
  mobileSessionHeaderMenuScopeKey,
  resolveMobileSessionHeaderMenu
} from './mobile-header-menu-target'
import { AGENT_SESSION_PHONE_RENAME_RUNTIME_CAPABILITY } from '../../../src/shared/agent-session/capabilities/structured-agent-session-surface-capabilities'
import { useRouteCapability } from '../worktree/execution-hosts/use-route-capability'
import { useRouteHandoff } from '../navigation/route-handoff'
import { useTitleMenuHistoryDelete } from './menu/use-title-menu-history-delete'
import { agentPaneKeyOfTab } from './menu/session-menu-operations'
import { BotSizeCaption, SizeCaption } from '../session-sizes/SizeCaption'
import { botSizeTarget, sessionSizeTarget } from '../session-sizes/size-targets'
import { isOwnBotHome } from '../../../src/shared/bots/bot-home-of'

type Props = {
  controller: MobileSessionController
  anchorRef: RefObject<HostInstance | null>
  align?: 'end' | 'center'
}

/** The header's one menu, from the title: a bot's Items, this tab's actions, the workspace's, then Close. */
export function MobileSessionHeaderMoreMenu({ controller, anchorRef, align }: Props) {
  const colors = useMobileColors()
  const t = useMobileTranslation()
  const hostUpdateLine = useHostUpdateToast().message
  const copyPath = useCopyPathAction()
  const router = useRouteHandoff()
  const {
    hostId,
    worktreeId,
    isFolderWorkspaceRoute,
    isFloatingWorkspaceRoute,
    headerMoreActionsTarget,
    setHeaderMoreActionsTarget,
    showAgentSessionHistoryAction,
    openAgentSessionHistory,
    showGitGraphAction,
    openGitGraph,
    routeBot,
    itemsOnPhone,
    activePanel,
    handlePanelTap,
    openBotPanel,
    canSplitTerminals,
    terminalSplitActive,
    setShowTerminalLayout,
    activeSessionTab,
    activeSessionTabId,
    sessionTabs,
    connState,
    createTabBusy,
    handleOpenQuickCommands
  } = controller
  const scopeKey = mobileSessionHeaderMenuScopeKey(hostId, worktreeId)
  const menu = resolveMobileSessionHeaderMenu({
    target: headerMoreActionsTarget,
    scopeKey,
    activeSessionTabId,
    sessionTabs
  })
  useEffect(() => {
    if (menu.stale) {
      setHeaderMoreActionsTarget(null)
    }
  }, [menu.stale, setHeaderMoreActionsTarget])
  // Hold the last open tab across the close fade so rows stay stable while fading out.
  const [renderedTab, setRenderedTab] = useState<MobileSessionTab | null>(null)
  if (menu.visible && renderedTab !== menu.tab) {
    setRenderedTab(menu.tab)
  }
  const menuTab = menu.visible ? menu.tab : renderedTab
  const historyDelete = useTitleMenuHistoryDelete(controller, menuTab)
  const workspaceOnPairedHost = useWorkspaceOnPairedHost()
  // Hosts that can't take a phone's rename leave the row out.
  const renamesChats = useRouteCapability(AGENT_SESSION_PHONE_RENAME_RUNTIME_CAPABILITY)
  const tabActionsDisabled = createTabBusy || connState !== 'connected'
  // Asked only while the menu shows, as the sheet it replaced asked only once opened.
  const workerActions = useMobileWorkerKeepOpenActions(
    controller.client,
    menu.visible ? workerSubjectOf(menu.tab ?? undefined) : null
  )
  // Prefetch on an active browser tab so the profile footer is ready before the menu opens.
  const wantsBrowserProfiles =
    (activeSessionTab?.type === 'browser' && Boolean(activeSessionTab.browserProfileId)) ||
    (menu.visible && menuTab?.type === 'browser' && Boolean(menuTab.browserProfileId))
  const browserProfiles = useMobileBrowserProfiles(controller.client, wantsBrowserProfiles)
  const browserProfileLabel =
    menuTab?.type === 'browser' && menuTab.browserProfileId && browserProfiles.length > 0
      ? browserSessionProfileLabel(
          browserProfiles.find((profile) => profile.id === menuTab.browserProfileId)?.label,
          menuTab.browserProfileId,
          t('session.browserProfile.default', 'Default')
        )
      : null
  const browserProfileFooter =
    browserProfileLabel !== null
      ? `${t('session.browserProfile.title', 'Profile')} · ${browserProfileLabel}`
      : null
  // Files, Source control and Checks live in the tabs sidebar.
  const workspace: ActionSheetAction[] = [
    ...copyPath(controller.worktreePath),
    ...(showAgentSessionHistoryAction
      ? [
          {
            id: 'agentHistory',
            label: t('session.headerMoreActionsSheet.agentHistory', 'Agent history'),
            hint: t(
              'session.headerMoreActionsSheet.agentHistoryHint',
              'Browse and resume agent sessions'
            ),
            renderIcon: () => (
              <MobileAgentSessionHistoryIcon size={17} color={colors.textPrimary} strokeWidth={2} />
            ),
            onPress: openAgentSessionHistory
          }
        ]
      : []),
    ...(showGitGraphAction && !routeBot
      ? [
          {
            id: 'gitGraph',
            label: t('sourceControl.gitGraph.title', 'Git Graph'),
            icon: GitGraph,
            closeBeforePress: true,
            onPress: openGitGraph
          }
        ]
      : []),
    // Desktop hides quick commands where there is no repo to run them in.
    ...(!isFolderWorkspaceRoute && !isFloatingWorkspaceRoute
      ? [
          {
            id: 'quickCommands',
            label: t('session.header.quickCommands', 'Quick commands'),
            icon: SquareChevronRight,
            disabled: tabActionsDisabled,
            closeBeforePress: true,
            onPress: handleOpenQuickCommands
          }
        ]
      : []),
    ...(canSplitTerminals || terminalSplitActive
      ? [
          {
            id: 'terminalLayout',
            label: t('session.header.terminalLayout', 'Terminal layout'),
            icon: Columns2,
            closeBeforePress: true,
            onPress: () => setShowTerminalLayout(true)
          }
        ]
      : [])
  ]
  const needsYou = routeBot?.needsYou ?? 0
  const ItemsMark = needsYou > 0 ? ItemsNeedYouIcon : ItemsIcon
  const botItems: ActionSheetAction[] =
    itemsOnPhone && routeBot
      ? [
          {
            id: 'items',
            label: t('session.header.items', 'Items'),
            ...(needsYou > 0
              ? {
                  status: String(needsYou),
                  accessibilityLabel: t(
                    'session.header.itemsNeedYou',
                    'Items, {{count}} need you',
                    { count: needsYou }
                  )
                }
              : {}),
            renderIcon: () => <ItemsMark size={17} color={colors.textPrimary} />,
            ...(activePanel === 'items' ? { checked: true } : {}),
            closeBeforePress: true,
            // Docked and open, it closes again as the sidebar row does.
            onPress: () =>
              activePanel === 'items' ? handlePanelTap('items') : openBotPanel({ tab: 'items' })
          }
        ]
      : []
  const tabRows = (): ActionSheetAction[] => {
    const tab = menuTab
    if (!tab) {
      return []
    }
    // Continue in terminal for a chat, in chat for a terminal: [] for any other tab.
    const continueIn: ActionSheetAction[] = [
      ...getMobileNativeChatCliForkActions({
        controller,
        tab: tab.type === 'agent-session' ? tab : null,
        workspaceOnPairedHost,
        t
      }).map((action) => ({ ...action, disabled: tabActionsDisabled })),
      ...getMobileTerminalChatContinuationActions({
        continuation: resolveMobileTerminalChatContinuation({
          tab,
          hostCapabilities: controller.hostCapabilities
        }),
        onContinue: (continuation) =>
          void continueMobileTerminalInChat(controller, continuation, hostUpdateLine),
        t
      }).map((action) => ({ ...action, disabled: tabActionsDisabled }))
    ]
    switch (tab.type) {
      case 'terminal':
        return typeof tab.terminal === 'string'
          ? [
              ...getMobileTerminalActionSheetActions({
                target: {
                  handle: tab.terminal,
                  title: tab.title,
                  isActive: tab.terminal === controller.activeHandle
                },
                tabs: [tab],
                isTabChatView: controller.nativeChatController.isTabChatView,
                nativeChatTranscriptIsLocalReadable: controller.nativeChatTranscriptIsLocalReadable,
                onToggleChat: controller.toggleTabChatView,
                chatContinuationActions: continueIn,
                isPhoneMode: (handle) =>
                  isTerminalPhoneDisplayMode(handle, controller.terminalModes),
                onToggleDisplayMode: (handle) => void controller.toggleDisplayMode(handle),
                onRename: controller.setRenameTarget,
                onClear: (target) => void controller.handleClearTerminal(target),
                t
              }),
              {
                id: 'keyPadSettings',
                label: t('session.header.keyPadSettings', 'Key pad settings'),
                icon: Keyboard,
                closeBeforePress: true,
                // The key pad's section opens Settings > Terminal > Key row.
                onPress: () => router.push('/terminal-keys')
              }
            ]
          : []
      case 'agent-session':
        return [
          ...continueIn,
          ...(renamesChats
            ? [
                {
                  id: 'rename',
                  label: t('session.terminalActionSheetActions.rename', 'Rename'),
                  icon: Pencil,
                  closeBeforePress: true,
                  onPress: () =>
                    controller.setRenameTarget({ sessionId: tab.sessionId, title: tab.title })
                }
              ]
            : [])
        ]
      case 'markdown':
      case 'file': {
        const doc = tab.type === 'markdown' ? controller.markdownDocs.get(tab.id) : undefined
        const path = tab.filePath || tab.relativePath
        return [
          // Copies what the phone shows, edits included, and leaves the draft in place.
          ...(doc?.status === 'ready'
            ? [
                {
                  id: 'copy',
                  label: doc.truncated
                    ? t('session.markdownReader.copyLoaded', 'Copy loaded')
                    : t('common.copy', 'Copy'),
                  icon: Copy,
                  onPress: () => void controller.copyMarkdownText(doc.localContent)
                }
              ]
            : []),
          ...(path
            ? [
                {
                  id: 'copyPath',
                  label: t('session.sheets.copyPath', 'Copy path'),
                  icon: FileText,
                  onPress: () =>
                    void controller.copyMarkdownText(
                      path,
                      t('session.useMarkdownActions.pathCopied', 'Path copied')
                    )
                }
              ]
            : []),
          {
            id: 'refresh',
            label: t('common.refresh', 'Refresh'),
            icon: RefreshCw,
            // A dirty markdown refresh asks first, in its own modal, once the menu's is gone.
            closeBeforePress: tab.type === 'markdown',
            onPress: () =>
              tab.type === 'markdown'
                ? controller.discardMarkdownLocalContent(tab)
                : void controller.readFileTab(tab)
          }
        ]
      }
      case 'browser':
        // Back, forward, reload, Copy link and the system browser are on the page's own bar or placeholder.
        return controller.browserHostSupport.hardReload
          ? [
              {
                id: 'hardReload',
                label: t('session.browserTabActionSheet.hardReload', 'Hard reload'),
                icon: RotateCw,
                onPress: () => void controller.handleBrowserHardReload(tab)
              }
            ]
          : []
    }
  }
  // A bot's Home stays open, as desktop's tab menu keeps it; the others still close from it.
  const closeActions = (tab: MobileSessionTab) =>
    tab.type === 'agent-session' && isOwnBotHome(controller.routeBot?.bot ?? null, tab.sessionId)
      ? controller.bulkCloseActions(tab.id)
      : controller.closeWithBulkActions(tab)
  const server = !workspaceOnPairedHost
  const menuChatSize = sessionSizeTarget(hostId, agentPaneKeyOfTab(menuTab), server)
  return (
    <>
      <PullDownMenu
        visible={menu.visible}
        anchorRef={anchorRef}
        align={align}
        header={
          hostId ? (
            <>
              <HostCaption hostId={hostId} />
              <SizeCaption target={menuChatSize} idOnly={Boolean(routeBot)} />
              {routeBot ? (
                <BotSizeCaption
                  target={botSizeTarget(hostId, worktreeId, controller.worktreePath, server)}
                  botId={routeBot.bot.id}
                  name={routeBot.bot.name}
                  chat={menuChatSize}
                  chatIsHome={
                    menuTab?.type === 'agent-session' &&
                    isOwnBotHome(routeBot.bot, menuTab.sessionId)
                  }
                />
              ) : null}
            </>
          ) : null
        }
        footer={browserProfileFooter}
        // A builder, so a closed menu scans no tabs on the header's renders.
        groups={() => [
          botItems,
          [...tabRows(), ...mobileSessionSheetActions(menuTab, controller, t), ...workerActions],
          workspace,
          menuTab ? closeActions(menuTab) : [],
          // A group of its own, a separator away from Close session.
          historyDelete.actions
        ]}
        onClose={() => setHeaderMoreActionsTarget(null)}
      />
      {historyDelete.element}
    </>
  )
}
