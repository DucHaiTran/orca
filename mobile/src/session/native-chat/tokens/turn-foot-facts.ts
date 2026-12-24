import type { AiVaultTurnTokens } from '../../../../../src/shared/ai-vault/contracts/ai-vault-turn-tokens'
import type { NativeChatTurnStatus } from '../../../../../src/shared/native-chat/transcript/turns/native-chat-turn-status'
import type { TurnWokenBy } from './turn-woken-by'

export type MobileNativeChatTurnFootFacts = {
  /** Null where the turn's time was never recorded. */
  status: NativeChatTurnStatus | null
  /** Undefined while they are read. */
  tokens: AiVaultTurnTokens | undefined
  /** The context window the agent reported for this turn; undefined where it did not. */
  contextWindow: number | undefined
  wokenBy?: TurnWokenBy
  /** The gap from what the row draws above it. */
  gap: number
}

export function sameTurnFoot(
  a: MobileNativeChatTurnFootFacts | undefined,
  b: MobileNativeChatTurnFootFacts | undefined
): boolean {
  return (
    a === b ||
    (!!a &&
      !!b &&
      a.tokens === b.tokens &&
      a.contextWindow === b.contextWindow &&
      a.wokenBy === b.wokenBy &&
      a.gap === b.gap &&
      a.status?.workedSeconds === b.status?.workedSeconds &&
      a.status?.verdict === b.status?.verdict)
  )
}
