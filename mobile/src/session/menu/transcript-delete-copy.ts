import type { Translate } from '../../i18n/mobile-i18n'
import type { DeleteHistoryOutcome } from './agent-transcript-delete'

/** What a deleted transcript leaves: some agents delete their own, the rest is a file on its computer. */
export function transcriptLoss(
  { agent, chat }: { agent?: string | null; chat: boolean },
  t: Translate
): string {
  const where =
    agent === 'codex' || agent === 'opencode2'
      ? t(
          'session.menu.deleteLossOwn',
          'The agent deletes this conversation for good. It does not go to the Trash.'
        )
      : t(
          'session.menu.deleteLossFile',
          'Its transcript file goes to that computer’s Trash. A server running Orca without a desktop has no Trash and deletes it for good.'
        )
  return [
    where,
    t(
      'session.menu.deleteLossResume',
      'The session can no longer be resumed, not from Orca and not from the agent’s own command line.'
    ),
    ...(chat
      ? [
          t(
            'session.menu.deleteChatCopy',
            'Orca’s own database on that computer still holds a copy of this chat’s messages.'
          )
        ]
      : []),
    t('session.menu.deleteKeepsCode', 'Your code files are not touched.')
  ].join('\n\n')
}

/** The two dialogs before a transcript is deleted; the second names the session and the loss. */
export function transcriptDeleteConfirmCopy(
  stage: 1 | 2,
  title: string,
  firstMessage: string | null,
  transcript: { agent?: string | null; chat: boolean },
  t: Translate
): { title: string; message: string; confirmLabel: string } {
  return stage === 1
    ? {
        title: t('session.menu.deleteTitle', 'Delete the history of {{title}}?', { title }),
        message:
          firstMessage ??
          t(
            'session.menu.deleteMessage',
            'The conversation is deleted from its computer. If the session is open, it closes first.'
          ),
        confirmLabel: t('session.menu.continue', 'Continue')
      }
    : {
        title: t(
          'session.menu.deleteTranscriptSure',
          'Really delete the transcript of {{title}}?',
          {
            title
          }
        ),
        message: transcriptLoss(transcript, t),
        confirmLabel: t('session.menu.deleteAction', 'Delete history')
      }
}

export function transcriptDeleteToast(
  outcome: DeleteHistoryOutcome,
  t: Translate
): { message: string; tone?: 'success' } {
  switch (outcome) {
    case 'deleted':
      return { message: t('session.menu.deleted', 'History deleted'), tone: 'success' }
    case 'not-found':
      return {
        message: t('session.menu.deleteNotFound', 'Orca could not find this session’s history')
      }
    case 'host-update-required':
      return {
        message: t(
          'session.menu.deleteNeedsUpdate',
          'Update Orca on that computer to delete history from here'
        )
      }
    case 'close-failed':
      return {
        message: t('session.menu.deleteCloseFailed', 'Could not close it, so nothing was deleted')
      }
    case 'closed-not-deleted':
      return {
        message: t(
          'session.menu.deleteClosedOnly',
          'The session is closed, but its transcript is still on that computer'
        )
      }
    case 'failed':
      return { message: t('session.menu.deleteFailed', 'Could not delete the history') }
  }
}
