import type { Translate } from '../../i18n/mobile-i18n'
import type { MobileSessionTabSummary } from '../tabs/mobile-session-tab-rows'
import type { SessionMenuTarget } from './session-menu-operations'

/** What a close ends; `tab` where nothing stops: files, web pages, and a bot's chat, which keeps running. */
export type ClosingKind = 'session' | 'terminal' | 'tab'

export function closingKindOfTab(
  { tab, agentId }: Pick<MobileSessionTabSummary, 'tab' | 'agentId'>,
  keepsRunning: boolean
): ClosingKind {
  if (tab.type === 'agent-session') {
    return keepsRunning ? 'tab' : 'session'
  }
  if (tab.type === 'terminal') {
    return agentId ? 'session' : 'terminal'
  }
  return 'tab'
}

/** A split closes as one tab, so it takes its panes' word only where they share one. */
export function closingKindOfTabs(kinds: readonly ClosingKind[]): ClosingKind {
  return kinds.every((kind) => kind === kinds[0]) ? (kinds[0] ?? 'tab') : 'tab'
}

export function closingKindOfLine(
  target: Pick<SessionMenuTarget, 'kind'>,
  keepsRunning: boolean
): ClosingKind {
  return keepsRunning ? 'tab' : target.kind === 'terminal' ? 'terminal' : 'session'
}

/** The button's words, in every menu and in the question it opens. */
export function closeActionLabel(kind: ClosingKind, t: Translate): string {
  switch (kind) {
    case 'session':
      return t('session.menu.closeAction', 'Close session')
    case 'terminal':
      return t('session.menu.closeTerminal', 'Close terminal')
    case 'tab':
      return t('session.tabMenu.closeTab', 'Close tab')
  }
}

export function closeQuestion(kind: ClosingKind, title: string, t: Translate): string {
  switch (kind) {
    case 'session':
      return t('session.menu.closeSessionTitle', 'Close session “{{title}}”?', { title })
    case 'terminal':
      return t('session.menu.closeTerminalTitle', 'Close terminal “{{title}}”?', { title })
    case 'tab':
      return t('session.menu.closeTabTitle', 'Close tab “{{title}}”?', { title })
  }
}

export function closedMessage(kind: ClosingKind, t: Translate): string {
  switch (kind) {
    case 'session':
      return t('session.menu.closed', 'Session closed')
    case 'terminal':
      return t('session.menu.closedTerminal', 'Terminal closed')
    case 'tab':
      return t('session.menu.closedTab', 'Tab closed')
  }
}
