import { useCallback, useState } from 'react'
import { Copy, ExternalLink, LayoutList, X } from 'lucide-react-native'
import { ActionSheetModal, type ActionSheetAction } from '../../components/sheets/ActionSheetModal'
import { ConfirmModal } from '../../components/sheets/ConfirmModal'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { useClipboardWriter } from '../../platform/clipboard/clipboard'
import { useCopyPathAction } from '../../platform/clipboard/use-copy-path-action'
import { sessionTabClose } from '../../session/tabs/mobile-session-tab-write-operations'
import type { RpcClient } from '../../transport/rpc/rpc-client-contract'
import { showToast } from '../../ui/components/Toast'
import type { Worktree } from '../../worktree/workspace-list/workspace-list-types'
import {
  workspaceSessionId,
  type OnWorkspaceSessionAction,
  type WorkspaceSessionRef
} from '../../worktree/session-lines/workspace-session-ref'
import { useWorkspaceTerminalTabs, workspaceTabIdForPane } from './use-workspace-terminal-tabs'
import { usePublishRecentLiveSessions } from './use-publish-recent-live-sessions'
import type { HostScreenController } from '../use-host-screen-controller'

type Target = { item: Worktree; session: WorkspaceSessionRef }

/** A session line's long-press menu and its confirmed close, for the workspace list. */
export function useWorkspaceSessionActions({
  client,
  openSession,
  openWorkspaceMenu
}: {
  client: RpcClient | null
  openSession: (item: Worktree, paneKey: string) => void
  openWorkspaceMenu: (item: Worktree) => void
}) {
  const t = useMobileTranslation()
  const clipboard = useClipboardWriter()
  const copyPath = useCopyPathAction()
  // Kept after a sheet closes, so its words hold still while it slides away.
  const [menu, setMenu] = useState<Target | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [closing, setClosing] = useState<Target | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)

  const onSessionAction = useCallback<OnWorkspaceSessionAction>((item, session, action) => {
    if (action === 'menu') {
      setMenu({ item, session })
      setMenuOpen(true)
    } else {
      setClosing({ item, session })
      setConfirmOpen(true)
    }
  }, [])

  const close = async (target: Target) => {
    const tabId = workspaceTabIdForPane(target.session.paneKey)
    if (!client || !tabId) {
      showToast({ message: t('components.worktreeListRow.closeFailed', 'Could not close it') })
      return
    }
    const reply = await sessionTabClose.request(client, {
      worktree: `id:${target.item.worktreeId}`,
      tabId,
      reason: 'user'
    })
    const response = sessionTabClose.interpret(reply)
    if (!response.accepted || response.value.refused) {
      showToast({ message: t('components.worktreeListRow.closeFailed', 'Could not close it') })
    }
  }

  const copy = (value: string, done: string) =>
    void clipboard.writeText(value).then(
      () => showToast({ message: done, tone: 'success' }),
      () => showToast({ message: t('common.copyFailed', 'Could not copy') })
    )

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
          hint: workspaceSessionId(menu.session),
          onPress: () =>
            copy(workspaceSessionId(menu.session), t('recent.sessionIdCopied', 'Session ID copied'))
        },
        ...copyPath(menu.item.path),
        {
          id: 'workspace',
          label: t('components.worktreeListRow.workspaceActions', 'Workspace actions…'),
          icon: LayoutList,
          closeBeforePress: true,
          onPress: () => openWorkspaceMenu(menu.item)
        },
        {
          id: 'close',
          label: t('components.worktreeListRow.closeSessionAction', 'Close session'),
          icon: X,
          destructive: true,
          closeBeforePress: true,
          onPress: () => onSessionAction(menu.item, menu.session, 'close')
        }
      ]
    : []

  const element = (
    <>
      <ActionSheetModal
        visible={menuOpen}
        title={menu?.session.title}
        subtitle={menu ? menu.item.displayName || menu.item.branch : undefined}
        actions={actions}
        onClose={() => setMenuOpen(false)}
      />
      <ConfirmModal
        visible={confirmOpen}
        title={t('components.worktreeListRow.closeSessionTitle', 'Close {{title}}?', {
          title: closing?.session.title ?? ''
        })}
        message={
          closing?.session.kind === 'agent'
            ? t(
                'components.worktreeListRow.closeAgentMessage',
                'This closes the tab and stops the agent session.'
              )
            : t(
                'components.worktreeListRow.closeTerminalMessage',
                'This closes the terminal and ends what runs in it.'
              )
        }
        confirmLabel={t('components.worktreeListRow.closeSessionAction', 'Close session')}
        destructive
        onConfirm={() => {
          setConfirmOpen(false)
          if (closing) {
            void close(closing)
          }
        }}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  )
  return { onSessionAction, element }
}

/** The list's open session lines: terminals by title, Recent's live sessions, and each line's menu. */
export function useWorkspaceSessionLines(controller: HostScreenController) {
  const { client, connState, displayWorktrees, hostId, actions, state } = controller
  const terminalTabs = useWorkspaceTerminalTabs({ client, connState, worktrees: displayWorktrees })
  usePublishRecentLiveSessions(hostId, displayWorktrees, terminalTabs)
  const { onSessionAction, element } = useWorkspaceSessionActions({
    client,
    openSession: actions.openWorktreeSession,
    openWorkspaceMenu: state.setActionTarget
  })
  return { terminalTabs, onSessionAction, sessionMenus: element }
}
