import type { AiVaultSessionDetailsArgs } from './ai-vault-session-details'

/** The most turns one request may name; the newest matter most, so a client drops the oldest. */
export const AI_VAULT_TURN_TOKENS_MAX_TURNS = 400

/** Tokens as the provider billed them. Never summed into one figure: a cache read costs a fraction of the rest. */
export type AiVaultTokenCounts = {
  input: number
  cacheWrite: number
  cacheRead: number
  output: number
}

/** A model and effort a call named; an absent part was not recorded. */
export type AiVaultTokenModel = { model?: string; effort?: string }

export type AiVaultTokenUse = {
  calls: number
  tokens: AiVaultTokenCounts
  /** Each distinct pair, in the order first used. */
  models: AiVaultTokenModel[]
}

export type AiVaultTokenCompaction = {
  trigger?: string
  tokensBefore?: number
  tokensAfter?: number
  /** From the agent's own running total, since no transcript row bills a compaction; it can hold small side calls. */
  estimated?: AiVaultTokenCounts
}

export type AiVaultTurnTokens = {
  id: string
  /** The session's own calls; subagents are never in here. */
  main: AiVaultTokenUse
  subagents?: AiVaultTokenUse & { agents: number }
  compactions?: AiVaultTokenCompaction[]
  /** What the turn's last call read: the context's length by then. */
  contextTokens?: number
}

export type AiVaultSessionTokens = {
  main: AiVaultTokenUse
  subagents?: AiVaultTokenUse & { agents: number }
  compactions: number
  /** The agent's running total less every call its transcripts bill: compaction and side calls. */
  unlisted?: AiVaultTokenCounts
  contextTokens?: number
  /** The window the agent last reported for this chat, given when no turns are asked for; absent where it never did. */
  contextWindowTokens?: number
}

export type AiVaultTurnTokensArgs = AiVaultSessionDetailsArgs & {
  /** The turns to fill in, by when each began on this host; empty asks for the session alone. */
  turns?: { id: string; startedAt: number }[]
}

export type AiVaultTurnTokensResult = {
  turns: AiVaultTurnTokens[]
  /** Null where the agent's transcript is missing or bills nothing. */
  session: AiVaultSessionTokens | null
}
