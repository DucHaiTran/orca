/** Native chat text has no in-place selection; its actions sheet offers the raw text only. */
export const MESSAGE_TEXT_TEST_ID = 'chat-message-text'

export const PRESSED_TEXT_SELECTION = false

export function pressIsInSelectingText(): boolean {
  return false
}

export function rememberPressedText(): void {}

export function selectPressedText(_on: { onStart: () => void; onUnavailable: () => void }): void {}
