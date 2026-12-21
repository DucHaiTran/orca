import { useState } from 'react'
import { Bot, Terminal, Trash2, X, type LucideIcon } from 'lucide-react-native'
import { hasSessionResumeCommand } from '../../../../src/shared/ai-vault/resume/session-resume-command-line'
import { useHostBotById } from '../../bots/host-bot-store'
import { ConfirmModal } from '../../components/sheets/ConfirmModal'
import type { Translate } from '../../i18n/mobile-i18n'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { useClipboardWriter } from '../../platform/clipboard/clipboard'
import { useRpcClientContext } from '../../transport/connection/client-context'
import { showToast } from '../../ui/components/Toast'
import {
  closeListedSession,
  deleteListedSessionHistory,
  readSessionResumeCommand,
  type SessionMenuTarget
} from './session-menu-operations'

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

type Step = { action: 'close' | 'delete'; stage: 1 | 2; target: SessionMenuTarget }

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

function confirmCopy(step: Step, botName: string | null, t: Translate) {
  const { title } = step.target
  const owned = botName
    ? ` ${t('session.menu.botOwnsWarning', '{{bot}} owns this session and may still be using it.', { bot: botName })}`
    : ''
  if (step.action === 'close') {
    return step.stage === 1
      ? {
          title: t('session.menu.closeTitle', 'Close {{title}}?', { title }),
          message: `${t('session.menu.closeMessage', 'The session stops on its computer. Its history stays, so it can be resumed later.')}${owned}`,
          confirmLabel: t('session.menu.continue', 'Continue')
        }
      : {
          title: t('session.menu.closeSureTitle', 'Really close it?'),
          message: t(
            'session.menu.closeLoss',
            'You lose: the running agent and anything it is doing right now, plus its terminal output. Unsent text in its prompt box is gone.'
          ),
          confirmLabel: t('session.menu.closeAction', 'Close session')
        }
  }
  return step.stage === 1
    ? {
        title: t('session.menu.deleteTitle', 'Delete the history of {{title}}?', { title }),
        message: `${t('session.menu.deleteMessage', 'The conversation is deleted from its computer. If the session is open, it closes first.')}${owned}`,
        confirmLabel: t('session.menu.continue', 'Continue')
      }
    : {
        title: t('session.menu.deleteSureTitle', 'Delete it for good?'),
        message: t(
          'session.menu.deleteLoss',
          'You lose: every message of this conversation. It can no longer be resumed, not from Orca and not from the agent’s own command line. This cannot be undone.'
        ),
        confirmLabel: t('session.menu.deleteAction', 'Delete history')
      }
}

/** Close session, Delete history and Copy resume command for a listed session, each confirmed twice. */
export function useSessionMenuActions() {
  const t = useMobileTranslation()
  const ctx = useRpcClientContext()
  const clipboard = useClipboardWriter()
  const [step, setStep] = useState<Step | null>(null)
  const botName = useSessionBotOwnerName(step?.target.botOwnerId)

  const clientOf = (hostId: string) => {
    const client = ctx.getAllClients().find((candidate) => candidate.hostId === hostId)?.client
    if (!client || ctx.getState(hostId) !== 'connected') {
      showToast({ message: t('session.menu.offline', 'That computer is not connected') })
      return null
    }
    return client
  }

  const run = async (done: Step) => {
    const client = clientOf(done.target.hostId)
    if (!client) {
      return
    }
    if (done.action === 'close') {
      const closed = await closeListedSession(client, done.target).catch(() => 'failed' as const)
      showToast(
        closed === 'closed'
          ? { message: t('session.menu.closed', 'Session closed'), tone: 'success' }
          : closed === 'not-open'
            ? { message: t('session.menu.notOpen', 'This session is no longer open') }
            : { message: t('components.worktreeListRow.closeFailed', 'Could not close it') }
      )
      return
    }
    const outcome = await deleteListedSessionHistory(client, done.target).catch(
      () => 'failed' as const
    )
    showToast(
      outcome === 'deleted'
        ? { message: t('session.menu.deleted', 'History deleted'), tone: 'success' }
        : {
            message:
              outcome === 'not-found'
                ? t('session.menu.deleteNotFound', 'Orca could not find this session’s history')
                : outcome === 'host-update-required'
                  ? t(
                      'session.menu.deleteNeedsUpdate',
                      'Update Orca on that computer to delete history from here'
                    )
                  : t('session.menu.deleteFailed', 'Could not delete the history')
          }
    )
  }

  const copyResume = async (target: SessionMenuTarget) => {
    const client = clientOf(target.hostId)
    if (!client) {
      return
    }
    const line = await readSessionResumeCommand(client, target).catch(() => null)
    if (!line) {
      showToast({
        message: t('session.menu.resumeUnknown', 'Orca does not know this session’s id yet')
      })
      return
    }
    void clipboard.writeText(line).then(
      () =>
        showToast({
          message: t('session.menu.resumeCopied', 'Resume command copied'),
          tone: 'success'
        }),
      () => showToast({ message: t('common.copyFailed', 'Could not copy') })
    )
  }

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
              label: t('session.menu.closeAction', 'Close session'),
              icon: X,
              destructive: true,
              onPress: () => setStep({ action: 'close', stage: 1, target })
            }
          ]
        : []),
      ...(agentLike && hasSessionResumeCommand(target.agentType)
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
        ...confirmCopy(step, botName, t),
        destructive: true,
        onCancel: () => setStep(null),
        onConfirm: () => {
          if (step.stage === 1) {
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
      onConfirm={() => confirm?.onConfirm()}
      onCancel={() => confirm?.onCancel()}
    />
  )
  return { itemsFor, confirm, element }
}
