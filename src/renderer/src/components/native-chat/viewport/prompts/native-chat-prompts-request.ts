const PROMPTS_REQUEST = 'orca:native-chat-prompts'

/** Asks the transcript under this chat pane to list its prompts. */
export function requestNativeChatPrompts(root: HTMLElement | null): void {
  root?.dispatchEvent(new CustomEvent(PROMPTS_REQUEST))
}

/** Answers for the pane that holds `inside`; the request is sent on the pane's own root. */
export function onNativeChatPromptsRequest(inside: HTMLElement, open: () => void): () => void {
  const listen = (event: Event): void => {
    if (event.target instanceof HTMLElement && event.target.contains(inside)) {
      open()
    }
  }
  // Capture on the window: the request does not bubble, so nothing else sees it.
  window.addEventListener(PROMPTS_REQUEST, listen, true)
  return () => window.removeEventListener(PROMPTS_REQUEST, listen, true)
}
