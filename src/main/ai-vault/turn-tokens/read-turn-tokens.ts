import { join } from 'node:path'
import type {
  AiVaultTurnTokensArgs,
  AiVaultTurnTokensResult
} from '../../../shared/ai-vault/contracts/ai-vault-turn-tokens'
import type { StructuredAgentSessionHost } from '../../native-chat/agent-session-wire/host/structured-agent-session-host'
import { agentReportedContextWindow } from '../../../shared/agent-session/conversation-context/structured-agent-session-context-usage'
import { resolveSessionFilePath } from '../../native-chat/session-file-resolver'
import { wslGatedReaddir } from '../../native-chat/transcript-filesystem/wsl-transcript-fs-access'
import { resolveNativeChatTranscriptAgent } from '../../../shared/native-chat/native-chat-agent-support'
import {
  isSubagentTranscriptFileName,
  subagentTranscriptsDirFor
} from '../scanners/claude/session-scanner-subagent-transcripts'
import { chatTranscriptRefs, type TranscriptRef } from '../session-details/chat-transcript-refs'
import { assignTurnTokens, type ConversationLedgers } from './assign-turn-tokens'
import type { TokenLedger } from './token-ledger'
import { readTokenLedger, type LedgerAgent } from './token-ledger-files'

const NOTHING: AiVaultTurnTokensResult = { turns: [], session: null }
const SUBAGENT_READS = 4

function ledgerAgent(agent: string): LedgerAgent | null {
  const transcript = resolveNativeChatTranscriptAgent(agent)
  return transcript === 'claude' || transcript === 'codex' || transcript === 'omp'
    ? transcript
    : null
}

async function subagentLedgers(filePath: string): Promise<TokenLedger[]> {
  const directory = subagentTranscriptsDirFor(filePath)
  const entries = await wslGatedReaddir(directory, 'scan').catch(() => [])
  const names = entries
    .filter((entry) => isSubagentTranscriptFileName(entry.name, entry.isFile()))
    .map((entry) => entry.name)
    .toSorted()
  const ledgers: TokenLedger[] = []
  for (let at = 0; at < names.length; at += SUBAGENT_READS) {
    const batch = names.slice(at, at + SUBAGENT_READS)
    ledgers.push(
      ...(await Promise.all(batch.map((name) => readTokenLedger(join(directory, name), 'claude'))))
    )
  }
  return ledgers
}

async function conversationLedgers(ref: TranscriptRef): Promise<ConversationLedgers | null> {
  const agent = ledgerAgent(ref.agent)
  const filePath =
    agent &&
    (await resolveSessionFilePath(ref.agent, ref.sessionId, {
      ...(ref.cwd ? { cwd: ref.cwd } : {}),
      ...(ref.transcriptPath ? { transcriptPath: ref.transcriptPath } : {})
    }))
  if (!agent || !filePath) {
    return null
  }
  return {
    main: await readTokenLedger(filePath, agent),
    subagents: agent === 'claude' ? await subagentLedgers(filePath) : []
  }
}

/** Only a chat's journal has it: transcripts never say how large the window is. */
async function chatContextWindow(
  chatSessionId: string,
  host: StructuredAgentSessionHost | null
): Promise<number | undefined> {
  try {
    const context = await (await host?.journalReads(chatSessionId))?.optionsContext(true)
    return agentReportedContextWindow(context?.contextUsage)
  } catch (error) {
    console.warn('[ai-vault] could not read a chat context window:', error)
    return undefined
  }
}

/** What each turn of one session spent, from the transcripts its agent wrote. */
export async function readAiVaultTurnTokens(
  args: AiVaultTurnTokensArgs,
  host: StructuredAgentSessionHost | null
): Promise<AiVaultTurnTokensResult> {
  const refs = 'chatSessionId' in args ? await chatTranscriptRefs(args.chatSessionId, host) : [args]
  const conversations: ConversationLedgers[] = []
  for (const ref of refs) {
    try {
      const ledgers = await conversationLedgers(ref)
      if (ledgers) {
        conversations.push(ledgers)
      }
    } catch (error) {
      console.warn('[ai-vault] could not read session tokens:', error)
    }
  }
  if (conversations.length === 0) {
    return NOTHING
  }
  const result = assignTurnTokens(conversations, args.turns ?? [])
  // A chat asking for its turns already holds their windows.
  const contextWindowTokens =
    'chatSessionId' in args && !args.turns?.length && result.session
      ? await chatContextWindow(args.chatSessionId, host)
      : undefined
  return contextWindowTokens && result.session
    ? { ...result, session: { ...result.session, contextWindowTokens } }
    : result
}
