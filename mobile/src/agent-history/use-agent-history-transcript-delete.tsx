import { useState, type ReactElement } from 'react'
import { Trash2 } from 'lucide-react-native'
import type { AiVaultSession } from '../../../src/shared/ai-vault/contracts/ai-vault-types'
// The sheet and toast this screen already loads, so the delete adds no web chunk of its own.
import { ActionSheetModal } from '../components/sheets/ActionSheetModal'
import { TransientToast, useTransientToast } from '../components/feedback/TransientToast'
import { useMobileTranslation } from '../i18n/use-mobile-translation'
import type { RpcClient } from '../transport/rpc/rpc-client-contract'
import { deleteAgentTranscript } from '../session/menu/agent-transcript-delete'
import {
  transcriptDeleteConfirmCopy,
  transcriptDeleteToast
} from '../session/menu/transcript-delete-copy'

/** Delete history for one Agent history entry: two dialogs, then its computer deletes the transcript. */
export function useAgentHistoryTranscriptDelete(
  client: RpcClient | null,
  onDeleted: () => void,
  bottomInset: number
): { start: (session: AiVaultSession) => void; element: ReactElement } {
  const t = useMobileTranslation()
  const toast = useTransientToast()
  const [step, setStep] = useState<{ session: AiVaultSession; stage: 1 | 2 } | null>(null)
  const run = async (session: AiVaultSession) => {
    if (!client) {
      toast.showToast(t('session.menu.offline', 'That computer is not connected'))
      return
    }
    const outcome = await deleteAgentTranscript(client, {
      agent: session.agent,
      sessionId: session.sessionId,
      filePath: session.filePath
    }).catch(() => 'failed' as const)
    toast.showToast(transcriptDeleteToast(outcome, t).message)
    if (outcome === 'deleted') {
      onDeleted()
    }
  }
  const copy = step
    ? transcriptDeleteConfirmCopy(
        step.stage,
        step.session.title,
        t('agentHistory.delete.message', 'The conversation is deleted from its computer.'),
        { agent: step.session.agent, chat: false },
        t
      )
    : null
  const element = (
    <>
      <ActionSheetModal
        visible={step !== null}
        title={copy?.title}
        message={copy?.message}
        cancelLabel={t('common.cancel', 'Cancel')}
        onClose={() => setStep(null)}
        actions={
          step && copy
            ? [
                {
                  id: 'confirm',
                  label: copy.confirmLabel,
                  icon: Trash2,
                  destructive: true,
                  skipAutoClose: step.stage === 1,
                  closeBeforePress: step.stage === 2,
                  onPress: () => {
                    if (step.stage === 1) {
                      setStep({ ...step, stage: 2 })
                      return
                    }
                    setStep(null)
                    void run(step.session)
                  }
                }
              ]
            : []
        }
      />
      <TransientToast message={toast.message} bottomInset={bottomInset} />
    </>
  )
  return { start: (session) => setStep({ session, stage: 1 }), element }
}
