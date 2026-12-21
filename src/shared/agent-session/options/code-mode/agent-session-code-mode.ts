import type { SessionOptionDescriptor } from '../../../native-chat/input/native-chat-session-options'
import type { StructuredAgentSessionOptionState } from '../structured-agent-session-options'

export const CODE_MODE_OPTION_ID = 'codeMode'

/** Claude fixes the mode with the first message, so a started chat only shows it when it is on. */
export function structuredAgentSessionCodeModeDescriptor(
  state: StructuredAgentSessionOptionState
): SessionOptionDescriptor | null {
  const on = state.record.values.codeMode?.value === true
  const unstarted = state.sessionNeverStarted === true
  if (!state.codeModeSupported || (!on && !unstarted)) {
    return null
  }
  return {
    id: CODE_MODE_OPTION_ID,
    label: 'Code mode',
    description: 'Set before the first message',
    category: 'mode',
    kind: { type: 'boolean', currentValue: on },
    valueSource: 'dispatched',
    transport: 'agent-session',
    settable: unstarted
  }
}

/** What resuming a conversation from a chat needs asked first: its own mode always wins. */
export function codeModeResumeChange(
  chat: { codeMode?: boolean } | null | undefined,
  conversation: { agent: string; codeMode?: boolean }
): 'leaves-code-mode' | 'enters-code-mode' | null {
  if (!chat || conversation.agent !== 'claude') {
    return null
  }
  const from = chat.codeMode === true
  const to = conversation.codeMode === true
  return from === to ? null : to ? 'enters-code-mode' : 'leaves-code-mode'
}

/** The chat's stored choice, for agents whose resting options take one. */
export function savedCodeMode(
  resting: { acceptsKey: (key: string) => boolean } | undefined,
  saved: Readonly<Record<string, string>>
): { codeMode?: boolean } {
  return resting?.acceptsKey(CODE_MODE_OPTION_ID) ? { codeMode: saved.codeMode === 'true' } : {}
}
