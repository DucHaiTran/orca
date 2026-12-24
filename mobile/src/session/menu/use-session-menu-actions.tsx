import { useState } from 'react'
import { Bot, Terminal, Trash2, X, type LucideIcon } from 'lucide-react-native'
import { hasSessionResumeCommand } from '../../../../src/shared/ai-vault/resume/session-resume-command-line'
import { useHostBotById } from '../../bots/host-bot-store'
import { ConfirmModal } from '../../components/sheets/ConfirmModal'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { useClipboardWriter } from '../../platform/clipboard/clipboard'
import { useRpcClientContext } from '../../transport/connection/client-context'
import { showToast } from '../../ui/components/Toast'
import { forgetDeletedSession } from '../../navigation/recent/forget-deleted-session'
import { hasDeletableTranscript } from './agent-transcript-delete'
import { useChatKeepsRunning } from './use-chat-keeps-running'
import { closeActionLabel, closedMessage, closingKindOfLine } from './close-words'
import {
  closeListedSession,
  deleteListedSessionHistory,
  readSessionResumeCommand,
  type SessionMenuTarget
} from './session-menu-operations'
import { confirmCopy, type CloseFacts, type SessionMenuStep } from './session-menu-confirm-copy'
import { transcriptDeleteToast } from './transcript-delete-copy'

export type { SessionMenuTarget } from './session-menu-operations'

/** One item of a session's menu; `note` is a line to read, not a button. */
export type SessionMenuItem = {
  id: string
  label: string
  icon: LucideIcon
  destructive?: boolean
  note?: boolean
  onPress: () => void
}

/** What the two dialogs in a row say; the second names what is lost. */
export type SessionMenuConfirm = {
  title: string
  message: string
  confirmLabel: string
  destructive: true
  onConfirm: () => void
  onCancel: () => void
}

/** The bot's name for a session it owns, or null. */
export function useSessionBotOwnerName(botOwnerId: string | undefined): string | null {
  const bot = useHostBotById(botOwnerId ?? '')
  const t = useMobileTranslation()
  if (!botOwnerId) {
    return null
  }
  return bot?.name || t('session.menu.botFallbackName', 'a bot')
}

/** Close session, Delete history and Copy resume command for a listed session, each confirmed twice. */
export function useSessionMenuActions({
  notify = showToast,
  closeShown
}: {
  /** Where the screen shows what happened; the default needs a ToastHost. */
  notify?: (toast: { message: string; tone?: 'success' }) => void
  /** Closes the session this screen shows, true once closed. */
  closeShown?: (target: SessionMenuTarget) => Promise<boolean>
} = {}) {
  const t = useMobileTranslation()
  const ctx = useRpcClientContext()
  const clipboard = useClipboardWriter()
  const [step, setStep] = useState<SessionMenuStep | null>(null)
  const botName = useSessionBotOwnerName(step?.target.botOwnerId)

  const saysKeepsRunning = useChatKeepsRunning(
    step?.action === 'close'
      ? (ctx.getAllClients().find(({ hostId }) => hostId === step.target.hostId)?.client ?? null)
      : null,
    step?.target.paneKey
  )
  const keepsRunning = saysKeepsRunning || step?.target.botChat === true

  const clientOf = (hostId: string) => {
    const client = ctx.getAllClients().find((candidate) => candidate.hostId === hostId)?.client
    if (!client || ctx.getState(hostId) !== 'connected') {
      notify({ message: t('session.menu.offline', 'That computer is not connected') })
      return null
    }
    return client
  }

  const run = async (done: SessionMenuStep) => {
    const client = clientOf(done.target.hostId)
    if (!client) {
      return
    }
    if (done.action === 'close') {
      const closed = await closeListedSession(client, done.target).catch(() => 'failed' as const)
      notify(
        closed === 'closed'
          ? {
              message: closedMessage(closingKindOfLine(done.target, keepsRunning), t),
              tone: 'success'
            }
          : closed === 'not-open'
            ? { message: t('session.menu.notOpen', 'This session is no longer open') }
            : { message: t('components.worktreeListRow.closeFailed', 'Could not close it') }
      )
      return
    }
    const outcome = await deleteListedSessionHistory(
      client,
      done.target,
      closeShown && (() => closeShown(done.target))
    ).catch(() => 'failed' as const)
    if (outcome === 'deleted') {
      forgetDeletedSession(done.target)
    }
    notify(transcriptDeleteToast(outcome, t))
  }

  const copyResume = async (target: SessionMenuTarget) => {
    const client = clientOf(target.hostId)
    if (!client) {
      return
    }
    const line = await readSessionResumeCommand(client, target).catch(() => null)
    if (!line) {
      notify({
        message: t('session.menu.resumeUnknown', 'Orca does not know this session’s id yet')
      })
      return
    }
    void clipboard.writeText(line).then(
      () =>
        notify({
          message: t('session.menu.resumeCopied', 'Resume command copied'),
          tone: 'success'
        }),
      () => notify({ message: t('common.copyFailed', 'Could not copy') })
    )
  }

  /** Close session for a swipe: the menu's own close, asked once with everything it stops and loses. */
  const askClose = (target: SessionMenuTarget, facts: CloseFacts) =>
    setStep({ action: 'close', stage: 2, target, facts })

  /** Close and delete history for the session a screen shows: the menu's own delete, asked twice. */
  const askCloseAndDelete = (target: SessionMenuTarget, facts: CloseFacts) =>
    setStep({ action: 'delete', stage: 1, target, facts })

  /** Whether an action could reach the session's computer now. */
  const reaches = (hostId: string): boolean =>
    ctx.getState(hostId) === 'connected' &&
    ctx.getAllClients().some((candidate) => candidate.hostId === hostId)

  /** The items for one session; the caller adds Open, Copy path and the rest around them. */
  const itemsFor = (target: SessionMenuTarget, ownerName: string | null): SessionMenuItem[] => {
    const agentLike = target.kind === 'agent' && Boolean(target.agentType)
    return [
      ...(agentLike && hasSessionResumeCommand(target.agentType)
        ? [
            {
              id: 'resume',
              label: t('session.menu.copyResume', 'Copy resume command'),
              icon: Terminal,
              onPress: () => void copyResume(target)
            }
          ]
        : []),
      ...(ownerName
        ? [
            {
              id: 'botNote',
              label: t(
                'session.menu.botOwned',
                'Owned by {{bot}}: closing or deleting it can break the bot’s work.',
                { bot: ownerName }
              ),
              icon: Bot,
              note: true,
              onPress: () => {}
            }
          ]
        : []),
      ...(target.open
        ? [
            {
              id: 'close',
              label: closeActionLabel(closingKindOfLine(target, target.botChat === true), t),
              icon: X,
              destructive: true,
              onPress: () => setStep({ action: 'close', stage: 1, target })
            }
          ]
        : []),
      ...(agentLike && !target.botChat && hasDeletableTranscript(target.agentType)
        ? [
            {
              id: 'delete',
              label: t('session.menu.deleteAction', 'Delete history'),
              icon: Trash2,
              destructive: true,
              onPress: () => setStep({ action: 'delete', stage: 1, target })
            }
          ]
        : [])
    ]
  }

  const confirm: SessionMenuConfirm | null = step
    ? {
        ...confirmCopy(step, botName ?? step.facts?.bot ?? null, keepsRunning, t),
        destructive: true,
        // The modal also cancels right after a confirm; the next question must outlive that.
        onCancel: () => setStep((current) => (current === step ? null : current)),
        onConfirm: () => {
          if (step.stage === 1 && !keepsRunning) {
            setStep({ ...step, stage: 2 })
            return
          }
          setStep(null)
          void run(step)
        }
      }
    : null

  const element = (
    <ConfirmModal
      visible={confirm !== null}
      title={confirm?.title ?? ''}
      message={confirm?.message}
      confirmLabel={confirm?.confirmLabel}
      destructive
      // A double tap on Continue lands on Cancel.
      confirmFirst={step?.stage === 2 && (step.action === 'delete' || !step.facts)}
      onConfirm={() => confirm?.onConfirm()}
      onCancel={() => confirm?.onCancel()}
    />
  )
  return { itemsFor, askClose, askCloseAndDelete, reaches, confirm, element }
}
