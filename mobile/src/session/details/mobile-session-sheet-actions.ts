import { Info, ListOrdered } from 'lucide-react-native'
import type { ActionSheetAction } from '../../components/sheets/ActionSheetModal'
import type { Translate } from '../../i18n/mobile-i18n'
import { isAiVaultAgent } from '../../../../src/shared/ai-vault/contracts/ai-vault-types'
import type { MobileSessionTab } from '../tabs/mobile-session-tabs'
import type { MobileSessionController } from '../use-mobile-session-controller'
import type { MobileSessionSheetRequest } from './mobile-session-sheet-request'

function detailsRequest(tab: MobileSessionTab | null): MobileSessionSheetRequest | null {
  if (tab?.type === 'agent-session') {
    return { kind: 'details', knownSessionId: null, args: { chatSessionId: tab.sessionId } }
  }
  const status = tab?.type === 'terminal' ? tab.agentStatus : null
  const session = status?.providerSession
  if (!session || !status.agentType || !isAiVaultAgent(status.agentType)) {
    return null
  }
  return {
    kind: 'details',
    knownSessionId: session.id,
    args: {
      agent: status.agentType,
      sessionId: session.id,
      ...(session.transcriptPath ? { transcriptPath: session.transcriptPath } : {})
    }
  }
}

/** A chat's own prompts, the only kind the host can list. */
export function promptsRequest(tab: MobileSessionTab | null): MobileSessionSheetRequest | null {
  return tab?.type === 'agent-session' ? { kind: 'prompts', chatSessionId: tab.sessionId } : null
}

/** A session menu's "Your prompts" and "Session details" rows. */
export function mobileSessionSheetActions(
  tab: MobileSessionTab | null,
  controller: Pick<MobileSessionController, 'setSessionSheet'>,
  t: Translate
): ActionSheetAction[] {
  const details = detailsRequest(tab)
  const prompts = promptsRequest(tab)
  return [
    ...(prompts
      ? [
          {
            id: 'prompts',
            label: t('session.prompts.title', 'Your prompts'),
            icon: ListOrdered,
            closeBeforePress: true,
            onPress: () => controller.setSessionSheet(prompts)
          }
        ]
      : []),
    ...(details
      ? [
          {
            id: 'details',
            label: t('session.details.title', 'Session details'),
            icon: Info,
            closeBeforePress: true,
            onPress: () => controller.setSessionSheet(details)
          }
        ]
      : [])
  ]
}
