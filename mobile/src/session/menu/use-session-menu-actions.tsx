import { useState } from 'react'
import { Bot, Terminal, Trash2, X, type LucideIcon } from 'lucide-react-native'
import { hasSessionResumeCommand } from '../../../../src/shared/ai-vault/resume/session-resume-command-line'
import { useHostBotById } from '../../bots/host-bot-store'
import { ConfirmModal } from '../../components/sheets/ConfirmModal'
import type { Translate } from '../../i18n/mobile-i18n'
import type { AgentDotState } from '../../worktree/agent-lineage/agent-row-display'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { useClipboardWriter } from '../../platform/clipboard/clipboard'
import { useRpcClientContext } from '../../transport/connection/client-context'
import { showToast } from '../../ui/components/Toast'
import { useChatKeepsRunning } from './use-chat-keeps-running'
import {
  closeActionLabel,
  closedMessage,
  closeQuestion,
  closingKindOfLine,
  type ClosingKind
} from './close-words'
import {
  closeListedSession,
  deleteListedSessionHistory,
  readSessionResumeCommand,
  type SessionMenuTarget
} from './session-menu-operations'
import { transcriptDeleteConfirmCopy, transcriptDeleteToast } from './transcript-delete-copy'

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

/** What a one-dialog Close names beside the session. */
type CloseFacts = {
  computer: string
  state?: AgentDotState
  /** The bot whose home the session is in, where no owner is recorded. */
  bot?: string
}

type Step = {
  action: 'close' | 'delete'
  stage: 1 | 2
  target: SessionMenuTarget
  /** Set where one dialog asks everything, as a swipe's. */
  facts?: CloseFacts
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

function closeLoss(kind: ClosingKind, t: Translate): string {
  if (kind === 'terminal') {
    return t(
      'session.menu.closeTerminalLoss',
      'You lose: anything running in it right now, plus its output.'
    )
  }
  return t(
    'session.menu.closeLoss',
    'You lose: the running agent and anything it is doing right now, plus its terminal output. Unsent text in its prompt box is gone.'
  )
}

/** A chat in a bot's home: the bot keeps running it, so closing stops nothing. */
function hideOnlyCopy(title: string, where: string, t: Translate) {
  return {
    title: closeQuestion('tab', title, t),
    message: `${where}${t('session.menu.closeHidesOnly', 'Only its tab closes. The session is a bot’s chat and keeps running.')}`,
    confirmLabel: closeActionLabel('tab', t)
  }
}

function closeOnceCopy(
  title: string,
  kind: ClosingKind,
  facts: CloseFacts,
  owned: string,
  t: Translate
) {
  const { computer, state } = facts
  const now =
    state === 'working' || state === 'monitoring'
      ? ` ${t('session.menu.closeRunning', 'It is running right now.')}`
      : state === 'waiting' || state === 'blocked' || state === 'permission'
        ? ` ${t('session.menu.closeWaiting', 'It is waiting for your answer.')}`
        : ''
  const where = t('session.menu.closeWhere', 'On {{computer}}.', { computer })
  return {
    title: closeQuestion(kind, title, t),
    message: [
      `${where}${now}${owned}`,
      closeLoss(kind, t),
      ...(kind === 'terminal'
        ? []
        : [t('session.menu.closeKeeps', 'Its history stays, so it can be resumed later.')])
    ].join('\n\n'),
    confirmLabel: closeActionLabel(kind, t)
  }
}

function confirmCopy(step: Step, botName: string | null, keepsRunning: boolean, t: Translate) {
  const { title } = step.target
  const kind = closingKindOfLine(step.target, keepsRunning)
  if (step.action === 'close' && keepsRunning) {
    const where = step.facts
      ? `${t('session.menu.closeWhere', 'On {{computer}}.', { computer: step.facts.computer })} `
      : ''
    return hideOnlyCopy(title, where, t)
  }
  const owned = botName
    ? ` ${t('session.menu.botOwnsWarning', '{{bot}} owns this session and may still be using it.', { bot: botName })}`
    : ''
  if (step.action === 'close' && step.facts) {
    return closeOnceCopy(title, kind, step.facts, owned, t)
  }
  if (step.action === 'close') {
    return step.stage === 1
      ? {
          title: closeQuestion(kind, title, t),
          message: `${
            kind === 'terminal'
              ? t('session.menu.closeTerminalMessage', 'The terminal stops on its computer.')
              : t(
                  'session.menu.closeMessage',
                  'The session stops on its computer. Its history stays, so it can be resumed later.'
                )
          }${owned}`,
          confirmLabel: t('session.menu.continue', 'Continue')
        }
      : {
          title: t('session.menu.closeSureTitle', 'Really close it?'),
          message: closeLoss(kind, t),
          confirmLabel: closeActionLabel(kind, t)
        }
  }
  const copy = transcriptDeleteConfirmCopy(step.stage, title, null, t)
  return step.stage === 1 ? { ...copy, message: `${copy.message}${owned}` } : copy
}

/** Close session, Delete history and Copy resume command for a listed session, each confirmed twice. */
export function useSessionMenuActions() {
  const t = useMobileTranslation()
  const ctx = useRpcClientContext()
  const clipboard = useClipboardWriter()
  const [step, setStep] = useState<Step | null>(null)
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
    const outcome = await deleteListedSessionHistory(client, done.target).catch(
      () => 'failed' as const
    )
    showToast(transcriptDeleteToast(outcome, t))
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

  /** Close session for a swipe: the menu's own close, asked once with everything it stops and loses. */
  const askClose = (target: SessionMenuTarget, facts: CloseFacts) =>
    setStep({ action: 'close', stage: 2, target, facts })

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
        ...confirmCopy(step, botName ?? step.facts?.bot ?? null, keepsRunning, t),
        destructive: true,
        onCancel: () => setStep(null),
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
      onConfirm={() => confirm?.onConfirm()}
      onCancel={() => confirm?.onCancel()}
    />
  )
  return { itemsFor, askClose, reaches, confirm, element }
}
