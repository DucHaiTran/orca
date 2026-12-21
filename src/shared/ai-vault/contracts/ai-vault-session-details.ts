import type { AiVaultAgent } from './ai-vault-types'

/** One session's facts, read from the end and the start of its transcript rather than a parse. */
export type AiVaultSessionDetails = {
  agent: AiVaultAgent | null
  /** The agent CLI's own id, the one it resumes by. */
  sessionId: string | null
  sizeBytes: number | null
  /** When the user last sent a prompt; null when the transcript's tail holds none. */
  lastPromptAt: number | null
  lastActivityAt: number | null
  /** Claude Code's code mode; null when the transcript does not say, or for another agent. */
  codeMode: boolean | null
  /** The transcript, what aiVault.deleteSession takes; older hosts omit it. */
  filePath?: string | null
}

export type AiVaultSessionDetailsArgs =
  | { chatSessionId: string }
  | { agent: AiVaultAgent; sessionId: string; cwd?: string; transcriptPath?: string }
