import { useState, type ReactElement } from 'react'
import type { AiVaultSession } from '../../../src/shared/ai-vault/contracts/ai-vault-types'
import { ConfirmModal } from '../components/sheets/ConfirmModal'
import { useMobileTranslation } from '../i18n/use-mobile-translation'
import type { RpcClient } from '../transport/rpc/rpc-client-contract'
import { showToast } from '../ui/components/Toast'
// Not the menu's operations: those would pull tab and details reads into this route's web chunks.
import { deleteAgentTranscript } from '../session/menu/agent-transcript-delete'
import {
  transcriptDeleteConfirmCopy,
  transcriptDeleteToast
} from '../session/menu/transcript-delete-copy'

/** Delete history for one Agent history entry: two dialogs, then its computer deletes the transcript. */
export function useAgentHistoryTranscriptDelete(
  client: RpcClient | null,
  onDeleted: () => void
): { start: (session: AiVaultSession) => void; element: ReactElement } {
  const t = useMobileTranslation()
  const [step, setStep] = useState<{ session: AiVaultSession; stage: 1 | 2 } | null>(null)
  const run = async (session: AiVaultSession) => {
    if (!client) {
      showToast({ message: t('session.menu.offline', 'That computer is not connected') })
      return
    }
    const outcome = await deleteAgentTranscript(client, {
      agent: session.agent,
      sessionId: session.sessionId,
      filePath: session.filePath
    }).catch(() => 'failed' as const)
    showToast(transcriptDeleteToast(outcome, t))
    if (outcome === 'deleted') {
      onDeleted()
    }
  }
  const copy = step
    ? transcriptDeleteConfirmCopy(
        step.stage,
        step.session.title,
        t('agentHistory.delete.message', 'The conversation is deleted from its computer.'),
        t
      )
    : null
  const element = (
    <ConfirmModal
      visible={step !== null}
      title={copy?.title ?? ''}
      message={copy?.message}
      confirmLabel={copy?.confirmLabel}
      destructive
      onConfirm={() => {
        if (!step) {
          return
        }
        if (step.stage === 1) {
          setStep({ ...step, stage: 2 })
          return
        }
        setStep(null)
        void run(step.session)
      }}
      onCancel={() => setStep(null)}
    />
  )
  return { start: (session) => setStep({ session, stage: 1 }), element }
}
