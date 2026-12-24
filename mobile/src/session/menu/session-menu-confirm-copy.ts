import { chatPaneKeySessionId } from '../../../../src/shared/agent-session/view/chat-pane-address'
import type { Translate } from '../../i18n/mobile-i18n'
import type { AgentDotState } from '../../worktree/agent-lineage/agent-row-display'
import { closeActionLabel, closeQuestion, closingKindOfLine, type ClosingKind } from './close-words'
import type { SessionMenuTarget } from './session-menu-operations'
import { transcriptDeleteConfirmCopy } from './transcript-delete-copy'

/** What a one-dialog Close names beside the session. */
export type CloseFacts = {
  computer: string
  state?: AgentDotState
  /** The bot whose home the session is in, where no owner is recorded. */
  bot?: string
  /** Who handed the session its work, or owns it, in words. */
  note?: string
}

export type SessionMenuStep = {
  action: 'close' | 'delete'
  stage: 1 | 2
  target: SessionMenuTarget
  /** Set where one dialog asks everything, as a swipe's. */
  facts?: CloseFacts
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

function stateNow(state: AgentDotState | undefined, t: Translate): string {
  return state === 'working' || state === 'monitoring'
    ? ` ${t('session.menu.closeRunning', 'It is running right now.')}`
    : state === 'waiting' || state === 'blocked' || state === 'permission'
      ? ` ${t('session.menu.closeWaiting', 'It is waiting for your answer.')}`
      : ''
}

function closeOnceCopy(
  title: string,
  kind: ClosingKind,
  facts: CloseFacts,
  owned: string,
  t: Translate
) {
  const { computer, state } = facts
  const now = stateNow(state, t)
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

export function confirmCopy(
  step: SessionMenuStep,
  botName: string | null,
  keepsRunning: boolean,
  t: Translate
) {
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
  const copy = transcriptDeleteConfirmCopy(
    step.stage,
    title,
    null,
    {
      agent: step.target.agentType,
      chat: chatPaneKeySessionId(step.target.paneKey) !== null
    },
    t
  )
  if (!step.facts) {
    return step.stage === 1 ? { ...copy, message: `${copy.message}${owned}` } : copy
  }
  const { computer, state, note } = step.facts
  return step.stage === 1
    ? {
        ...copy,
        title: t('session.menu.closeDeleteTitle', 'Close “{{title}}” and delete its history?', {
          title
        }),
        message: [
          `${t('session.menu.closeWhere', 'On {{computer}}.', { computer })}${stateNow(state, t)}${note ? ` ${note}` : owned}`,
          t(
            'session.menu.closeDeleteMessage',
            'The session closes, then its transcript is deleted from that computer.'
          )
        ].join('\n\n')
      }
    : { ...copy, confirmLabel: t('session.menu.closeDeleteConfirm', 'Close and delete') }
}

export const closeAndDeleteLabel = (t: Translate) =>
  t('session.menu.closeDeleteAction', 'Close and delete history')
