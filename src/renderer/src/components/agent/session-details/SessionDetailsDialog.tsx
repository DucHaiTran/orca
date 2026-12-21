import { useEffect, useState, type ReactNode } from 'react'
import { Copy } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'

import { useIntlLocale, useTranslate } from '@/i18n/use-translate'
import { tryRuntimeTargetForWorktreeOwner } from '@/store/slices/worktrees/listing/worktree-owner-target'
import { callRuntimeRpc } from '@/runtime/rpc/calls/runtime-rpc-call'
import { appStoreActions } from '@/store/actions'
import { useAppStore } from '@/store/index'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import { formatTimeAgo } from '@/components/right-sidebar/ai-vault/session-list/ai-vault-session-time'
import type { AiVaultSessionDetails } from '../../../../../shared/ai-vault/contracts/ai-vault-session-details'
import { formatFileSize } from '../../../../../shared/text/format-bytes'
import type { SessionDetailsModalRequest } from './session-details-modal'

/** One session's id, size on disk and last prompt, read by the host that keeps its transcript. */
export default function SessionDetailsDialog(): React.JSX.Element | null {
  const modalData = useAppStoreKey('modalData')
  const [request] = useState(() => modalData.request as SessionDetailsModalRequest | undefined)
  return request ? <DetailsDialog request={request} /> : null
}

function DetailsDialog({ request }: { request: SessionDetailsModalRequest }) {
  const t = useTranslate()
  const locale = useIntlLocale()
  const [details, setDetails] = useState<AiVaultSessionDetails | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let current = true
    const target = tryRuntimeTargetForWorktreeOwner(useAppStore.getState(), request.worktreeId)
    const read = target
      ? callRuntimeRpc<AiVaultSessionDetails>(target, 'aiVault.sessionDetails', request.args)
      : Promise.reject(new Error('no owner'))
    read.then(
      (result) => current && setDetails(result),
      () => current && setFailed(true)
    )
    return () => {
      current = false
    }
  }, [request])
  const sessionId = details?.sessionId ?? request.knownSessionId
  const pending = details || failed ? t('sessionDetails.unknown', 'Unknown') : '…'
  const time = (at: number | null | undefined) =>
    at ? `${formatTimeAgo(at, t)} · ${new Date(at).toLocaleString(locale)}` : pending
  const copy = async (id: string) => {
    try {
      await window.api.ui.writeClipboardText(id)
      toast.success(
        t('components.terminalPane.TerminalContextMenu.copySessionIdSuccess', 'Session ID copied')
      )
    } catch {
      toast.error(
        t(
          'components.terminalPane.TerminalContextMenu.copySessionIdError',
          'Unable to copy session ID'
        )
      )
    }
  }
  return (
    <Dialog open onOpenChange={(open) => !open && appStoreActions.closeModal()}>
      <DialogContent className="max-w-md sm:max-w-md" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{t('sessionDetails.title', 'Session details')}</DialogTitle>
        </DialogHeader>
        <dl className="flex min-w-0 flex-col gap-3 text-sm">
          <Row label={t('sessionDetails.id', 'Session ID')}>
            <span className="flex min-w-0 items-center gap-1">
              <span className="min-w-0 select-text font-mono text-xs [overflow-wrap:anywhere]">
                {sessionId ?? pending}
              </span>
              {sessionId ? (
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label={t(
                    'components.terminalPane.TerminalContextMenu.copySessionId',
                    'Copy Session ID'
                  )}
                  onClick={() => void copy(sessionId)}
                >
                  <Copy className="size-3" />
                </Button>
              ) : null}
            </span>
          </Row>
          <Row label={t('sessionDetails.size', 'Size')}>
            {details?.sizeBytes == null ? pending : formatFileSize(details.sizeBytes)}
          </Row>
          <Row label={t('sessionDetails.lastPrompt', 'Last prompt')}>
            {time(details?.lastPromptAt)}
          </Row>
          <Row label={t('sessionDetails.lastActivity', 'Last activity')}>
            {time(details?.lastActivityAt)}
          </Row>
          {details?.codeMode ? (
            <Row label={t('sessionDetails.mode', 'Mode')}>
              {t('sessionDetails.codeMode', 'Code mode')}
            </Row>
          ) : null}
        </dl>
      </DialogContent>
    </Dialog>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="min-w-0 tabular-nums">{children}</dd>
    </div>
  )
}
