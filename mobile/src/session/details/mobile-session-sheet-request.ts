import type { AiVaultSessionDetailsArgs } from '../../../../src/shared/ai-vault/contracts/ai-vault-session-details'

/** The sheet a session's menu opened, pinned to the session it was opened for. */
export type MobileSessionSheetRequest =
  | { kind: 'details'; knownSessionId: string | null; args: AiVaultSessionDetailsArgs }
  | { kind: 'prompts'; chatSessionId: string }
