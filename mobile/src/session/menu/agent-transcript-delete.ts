import {
  readRuntimeAiVaultDeleteSessionResponse,
  runtimeAiVaultDeleteSessionParams
} from '../../../../src/shared/ai-vault/contracts/ai-vault-runtime-session-delete'
import { AI_VAULT_PHONE_DELETE_SESSION_RUNTIME_CAPABILITY } from '../../../../src/shared/ai-vault/contracts/ai-vault-runtime-capabilities'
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

/** Whether the computer takes a delete from a phone; one that does not refuses it only after the close. */
export async function hostDeletesTranscripts(client: RpcClient): Promise<boolean> {
  const response = (await client.sendRequest('status.get')) as RuntimeRpcResponse<unknown>
  const capabilities =
    response.ok === true ? (response.result as { capabilities?: unknown })?.capabilities : null
  return (
    Array.isArray(capabilities) &&
    capabilities.includes(AI_VAULT_PHONE_DELETE_SESSION_RUNTIME_CAPABILITY)
  )
}

/** Deletes an agent's own transcript file on its computer, which checks the path itself. */
export async function deleteAgentTranscript(
  client: RpcClient,
  transcript: AgentTranscript
): Promise<DeleteHistoryOutcome> {
  if (!(await hostDeletesTranscripts(client))) {
    return 'host-update-required'
  }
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
