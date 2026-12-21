import type { Translate } from '../../i18n/mobile-i18n'
import type { DeleteHistoryOutcome } from './session-menu-operations'

/** The two dialogs before a transcript is deleted; the second names the session and the loss. */
export function transcriptDeleteConfirmCopy(
  stage: 1 | 2,
  title: string,
  firstMessage: string | null,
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
          'session.menu.deleteTranscriptSureTitle',
          'Delete the transcript of {{title}} for good?',
          {
            title
          }
        ),
        message: t(
          'session.menu.deleteTranscriptLoss',
          'The agent’s transcript file for this session is deleted from its computer (a desktop moves it to the Trash). Every message is lost, and the session can no longer be resumed, not from Orca and not from the agent’s own command line.'
        ),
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
    case 'failed':
      return { message: t('session.menu.deleteFailed', 'Could not delete the history') }
  }
}
