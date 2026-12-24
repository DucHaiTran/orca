import {
  readRuntimeAiVaultDeleteSessionResponse,
  runtimeAiVaultDeleteSessionParams
} from '../../../../src/shared/ai-vault/contracts/ai-vault-runtime-session-delete'
import { isAiVaultDeletableAgent } from '../../../../src/shared/ai-vault/contracts/ai-vault-session-deletion'
import {
  isAiVaultAgent,
  type AiVaultAgent
} from '../../../../src/shared/ai-vault/contracts/ai-vault-types'
import type { RuntimeRpcResponse } from '../../../../src/shared/remote-runtime/rpc/runtime-rpc-envelope'
import type { RpcClient } from '../../transport/rpc/rpc-client-contract'

export type DeleteHistoryOutcome =
  | 'deleted'
  | 'not-found'
  | 'host-update-required'
  | 'close-failed'
  | 'closed-not-deleted'
  | 'failed'

export type AgentTranscript = { agent: AiVaultAgent; sessionId?: string; filePath: string }

/** Deletes an agent's own transcript file on its computer, which checks the path itself. */
export async function deleteAgentTranscript(
  client: RpcClient,
  transcript: AgentTranscript
): Promise<DeleteHistoryOutcome> {
  const response = (await client.sendRequest(
    'aiVault.deleteSession',
    runtimeAiVaultDeleteSessionParams(transcript)
  )) as RuntimeRpcResponse<unknown>
  const result = readRuntimeAiVaultDeleteSessionResponse(response, transcript.agent)
  if (result.outcome === 'deleted') {
    return 'deleted'
  }
  return result.outcome === 'rejected' && result.reason === 'host-update-required'
    ? 'host-update-required'
    : 'failed'
}

export function hasDeletableTranscript(agent: string | null | undefined): boolean {
  return Boolean(agent && isAiVaultAgent(agent) && isAiVaultDeletableAgent(agent))
}
