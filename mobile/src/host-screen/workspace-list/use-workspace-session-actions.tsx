import { chatPaneKeySessionId } from '../../../../src/shared/agent-session/view/chat-pane-address'
import { HostCaption } from '../../host-descriptors/HostVersionText'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Copy, ExternalLink, LayoutList } from 'lucide-react-native'
import { ActionSheetModal, type ActionSheetAction } from '../../components/sheets/ActionSheetModal'
import { SizeCaption } from '../../session-sizes/SizeCaption'
import { sessionSizeTarget } from '../../session-sizes/size-targets'
import { useStoredSize } from '../../session-sizes/use-session-size'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { useClipboardWriter } from '../../platform/clipboard/clipboard'
import { useCopyPathAction } from '../../platform/clipboard/use-copy-path-action'
import {
  useSessionBotOwnerName,
  useSessionMenuActions,
  type SessionMenuItem,
  type SessionMenuTarget
} from '../../session/menu/use-session-menu-actions'
import { showToast } from '../../ui/components/Toast'
import type { Worktree } from '../../worktree/workspace-list/workspace-list-types'
import {
  workspaceSessionId,
  type OnWorkspaceSessionAction,
  type WorkspaceSessionRef
} from '../../worktree/session-lines/workspace-session-ref'
import { useWorkspaceTerminalTabs } from './use-workspace-terminal-tabs'
import { usePublishRecentLiveSessions } from './use-publish-recent-live-sessions'
import type { HostScreenController } from '../use-host-screen-controller'
import { useSessionLineFacts } from './use-session-line-facts'
import { publishSessionLineFacts, useSessionLinesReloadNonce } from './session-line-facts-store'

type Target = { item: Worktree; session: WorkspaceSessionRef }

function menuTargetOf(hostId: string, { item, session }: Target): SessionMenuTarget {
  const owner = item.botOwner && !item.botOwner.released ? item.botOwner.botId : undefined
  return {
    hostId,
    worktreeId: item.worktreeId,
    paneKey: session.paneKey,
    title: session.title,
    kind: session.kind,
    agentType: session.agentType ?? null,
    ...(owner ? { botOwnerId: owner } : {}),
    open: true,
    botChat: item.botHome === true && chatPaneKeySessionId(session.paneKey) !== null
  }
}

/** A session line's menu (its ⋮ or a long press) with the twice-confirmed close and delete. */
export function useWorkspaceSessionActions({
  hostId,
  openSession,
  openWorkspaceMenu
}: {
  hostId: string
  openSession: (item: Worktree, paneKey: string) => void
  openWorkspaceMenu: (item: Worktree) => void
}) {
  const t = useMobileTranslation()
  const clipboard = useClipboardWriter()
  const copyPath = useCopyPathAction()
  const sessionMenu = useSessionMenuActions()
  // Rows are memoized; the callback stays the same while the menu's state moves.
  const sessionMenuRef = useRef(sessionMenu)
  sessionMenuRef.current = sessionMenu
  // Kept after a sheet closes, so its words hold still while it slides away.
  const [menu, setMenu] = useState<Target | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const target = menu ? menuTargetOf(hostId, menu) : null
  const ownerName = useSessionBotOwnerName(target?.botOwnerId)
  const items = target ? sessionMenu.itemsFor(target, ownerName) : []

  const onSessionAction = useCallback<OnWorkspaceSessionAction>(
    (item, session, action) => {
      setMenu({ item, session })
      if (action === 'menu') {
        setMenuOpen(true)
        return
      }
      sessionMenuRef.current
        .itemsFor(menuTargetOf(hostId, { item, session }), null)
        .find((entry) => entry.id === 'close')
        ?.onPress()
    },
    [hostId]
  )

  const copy = (value: string, done: string) =>
    void clipboard.writeText(value).then(
      () => showToast({ message: done, tone: 'success' }),
      () => showToast({ message: t('common.copyFailed', 'Could not copy') })
    )

  const fromItem = (entry: SessionMenuItem): ActionSheetAction => ({
    id: entry.id,
    label: entry.label,
    icon: entry.icon,
    ...(entry.destructive ? { destructive: true } : {}),
    ...(entry.note ? { disabled: true, group: 'note' } : { closeBeforePress: true }),
    onPress: entry.onPress
  })

  // A plain terminal has no agent, so nothing stored to size.
  const sized = menu?.session.agentType ? sessionSizeTarget(hostId, menu.session.paneKey) : null
  const agentSessionId = useStoredSize(sized).size?.sessionId
  const copyableId = menu ? (agentSessionId ?? workspaceSessionId(menu.session)) : ''

  const actions: ActionSheetAction[] = menu
    ? [
        {
          id: 'open',
          label: t('recent.open', 'Open'),
          icon: ExternalLink,
          onPress: () => openSession(menu.item, menu.session.paneKey)
        },
        {
          id: 'copySessionId',
          label: t('recent.copySessionId', 'Copy session ID'),
          icon: Copy,
          hint: copyableId,
          onPress: () => copy(copyableId, t('recent.sessionIdCopied', 'Session ID copied'))
        },
        ...items.filter((entry) => entry.id === 'resume').map(fromItem),
        ...copyPath(menu.item.path),
        {
          id: 'workspace',
          label: t('components.worktreeListRow.workspaceActions', 'Workspace actions…'),
          icon: LayoutList,
          closeBeforePress: true,
          onPress: () => openWorkspaceMenu(menu.item)
        },
        ...items.filter((entry) => entry.id !== 'resume').map(fromItem)
      ]
    : []

  const element = (
    <>
      <ActionSheetModal
        visible={menuOpen}
        title={menu?.session.title}
        subtitle={menu ? menu.item.displayName || menu.item.branch : undefined}
        caption={
          hostId ? (
            <>
              <HostCaption hostId={hostId} center />
              <SizeCaption target={sized} center />
            </>
          ) : null
        }
        actions={actions}
        onClose={() => setMenuOpen(false)}
      />
      {sessionMenu.element}
    </>
  )
  return { onSessionAction, element }
}

/** The list's open session lines: terminals by title, Recent's live sessions, and each line's menu. */
export function useWorkspaceSessionLines(controller: HostScreenController) {
  const { client, connState, displayWorktrees, hostId, actions, state } = controller
  const reloadNonce = useSessionLinesReloadNonce()
  const terminalTabs = useWorkspaceTerminalTabs({
    client,
    connState,
    worktrees: displayWorktrees,
    reloadNonce
  })
  usePublishRecentLiveSessions(hostId, displayWorktrees, terminalTabs)
  const lineFacts = useSessionLineFacts({
    hostId,
    client,
    connState,
    worktrees: displayWorktrees,
    terminalTabs,
    reloadNonce
  })
  useEffect(() => publishSessionLineFacts(lineFacts), [lineFacts])
  const { onSessionAction, element } = useWorkspaceSessionActions({
    hostId: hostId ?? '',
    openSession: actions.openWorktreeSession,
    openWorkspaceMenu: state.setActionTarget
  })
  return { terminalTabs, onSessionAction, sessionMenus: element }
}
