import type { ReactElement } from 'react'
import { Trash2 } from 'lucide-react-native'
import { chatPaneKey } from '../../../../src/shared/agent-session/view/chat-pane-address'
import type { ActionSheetAction } from '../../components/sheets/ActionSheetModal'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { useRecentHostName } from '../../navigation/recent/use-recent-host-name'
import { mobileSessionTabDotState } from '../tabs/mobile-session-tab-rows'
import type { MobileSessionTab } from '../tabs/mobile-session-tabs'
import { useTabStopOwnerNote } from '../tabs/use-tab-stop-owner-note'
import type { MobileSessionController } from '../use-mobile-session-controller'
import { hasDeletableTranscript } from './agent-transcript-delete'
import { closeAndDeleteLabel } from './session-menu-confirm-copy'
import { paneKeyOf, type SessionMenuTarget } from './session-menu-operations'
import { useSessionMenuActions } from './use-session-menu-actions'

/** The agent of a tab whose transcript its computer can delete, and the pane that names it. */
export function deletableSessionOfTab(
  tab: MobileSessionTab | null
): Pick<SessionMenuTarget, 'paneKey' | 'agentType'> | null {
  if (tab?.type === 'agent-session') {
    return hasDeletableTranscript(tab.agent)
      ? { paneKey: chatPaneKey(tab.sessionId), agentType: tab.agent }
      : null
  }
  if (tab?.type !== 'terminal' || !tab.agentStatus?.providerSession) {
    return null
  }
  const agentType = tab.agentStatus.agentType
  const paneKey = hasDeletableTranscript(agentType) ? paneKeyOf(tab) : null
  return paneKey ? { paneKey, agentType } : null
}

/** The title menu's Close and delete history, for the tab the menu is on. */
export function useTitleMenuHistoryDelete(
  controller: Pick<
    MobileSessionController,
    | 'client'
    | 'hostId'
    | 'worktreeId'
    | 'connState'
    | 'handleCloseSessionTab'
    | 'keepsRunningOnClose'
    | 'showToast'
  >,
  tab: MobileSessionTab | null
): { actions: ActionSheetAction[]; element: ReactElement } {
  const t = useMobileTranslation()
  const { client, hostId, worktreeId, connState } = controller
  const session = tab && !controller.keepsRunningOnClose(tab) ? deletableSessionOfTab(tab) : null
  const computer = useRecentHostName(hostId ?? '')
  const note = useTabStopOwnerNote({ client, hostId, worktreeId }, session ? tab : null)
  const menu = useSessionMenuActions({
    notify: ({ message }) => controller.showToast(message, 3000),
    closeShown: async ({ paneKey }) =>
      tab !== null && session?.paneKey === paneKey && (await controller.handleCloseSessionTab(tab))
  })
  if (!hostId || !tab || !session) {
    return { actions: [], element: menu.element }
  }
  const target: SessionMenuTarget = {
    hostId,
    worktreeId,
    ...session,
    title: tab.title,
    kind: 'agent',
    open: true
  }
  return {
    actions: [
      {
        id: 'closeAndDelete',
        label: closeAndDeleteLabel(t),
        icon: Trash2,
        destructive: true,
        disabled: connState !== 'connected',
        closeBeforePress: true,
        onPress: () =>
          menu.askCloseAndDelete(target, {
            computer,
            state: mobileSessionTabDotState(tab, Date.now()),
            ...(note ? { note } : {})
          })
      }
    ],
    element: menu.element
  }
}
