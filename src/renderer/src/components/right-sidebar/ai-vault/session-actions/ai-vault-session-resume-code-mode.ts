import { useAppStore } from '@/store/index'
import { translate } from '@/i18n/i18n'
import { codeModeResumeChange } from '../../../../../../shared/agent-session/options/code-mode/agent-session-code-mode'
import { chatPaneKey } from '../../../../../../shared/agent-session/view/structured-agent-session-projection'
import type { AiVaultSession } from '../../../../../../shared/ai-vault/contracts/ai-vault-types'
import type { Tab } from '../../../../../../shared/workspace-layout/tab-groups/tab-types'
import type { ConfirmationDialogContextValue } from '@/components/dismiss/confirmation/confirmation-dialog-context'

/** How resuming this conversation in place of the chat would change its code mode; null when it would not. */
export function aiVaultResumeCodeModeChange(
  chat: Tab | undefined,
  session: Pick<AiVaultSession, 'agent' | 'codeMode'>
): ReturnType<typeof codeModeResumeChange> {
  return codeModeResumeChange(chat ? { codeMode: chatCodeMode(chat) } : null, session)
}

function chatCodeMode(chat: Tab): boolean {
  return (
    useAppStore.getState().agentStatusByPaneKey.get(chatPaneKey(chat.entityId))?.codeMode === true
  )
}

export function confirmCodeModeChange(
  confirm: ConfirmationDialogContextValue,
  session: AiVaultSession,
  change: 'leaves-code-mode' | 'enters-code-mode'
): Promise<boolean> {
  return confirm({
    title: translate('components.native-chat.resumeCommand.codeModeTitle', 'Switch code mode?'),
    description:
      change === 'leaves-code-mode'
        ? translate(
            'components.native-chat.resumeCommand.leavesCodeMode',
            '“{{title}}” was not started in code mode. It will continue without code mode.',
            { title: session.title }
          )
        : translate(
            'components.native-chat.resumeCommand.entersCodeMode',
            '“{{title}}” was started in code mode. It will continue in code mode.',
            { title: session.title }
          ),
    confirmLabel: translate('components.native-chat.resumeCommand.continue', 'Continue'),
    initialFocus: 'confirm',
    ignoresOpeningGesture: true
  })
}
