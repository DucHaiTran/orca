import type { HostInstance } from 'react-native'

/** On a page element, asks the shell to hide its Recent while the element is mounted; see MobileWebShellBarRoom. */
export const SHELL_RECENT_HIDE_ATTRIBUTE = 'data-orca-shell-recent'

/** A ref for a View inside a full-screen view the shell's Recent would cover. */
export function hideShellRecentWhileMounted(node: HostInstance | null): void {
  if (typeof HTMLElement !== 'undefined' && node instanceof HTMLElement) {
    node.setAttribute(SHELL_RECENT_HIDE_ATTRIBUTE, 'hide')
  }
}
