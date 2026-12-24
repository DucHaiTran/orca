import * as z from 'zod'
import type { RpcClient } from '../../transport/rpc/rpc-client-contract'
import { bindDeferredRpcOperation, defineRpcOperation } from '../../transport/rpc/rpc-operation'
import { rpcResultVariant } from '../../transport/rpc/rpc-operation-result-reader'

const detailsSchema = z.object({
  agent: z.string().nullish().catch(null),
  sessionId: z.string().nullable(),
  sizeBytes: z.number().nullable(),
  lastPromptAt: z.number().nullable(),
  lastActivityAt: z.number().nullable(),
  codeMode: z.boolean().nullable(),
  filePath: z.string().nullish().catch(null)
})

export type MobileSessionDetails = z.output<typeof detailsSchema>

export const sessionDetailsRead = bindDeferredRpcOperation(
  defineRpcOperation({
    name: 'aiVault.session-details',
    method: 'aiVault.sessionDetails',
    acceptance: 'require-result-or-throw-message',
    barrier: 'after-caller-barrier',
    read: rpcResultVariant('session-details', detailsSchema)
  })
)

const promptsSchema = z.object({
  entries: z.array(
    z.object({
      itemId: z.string(),
      preview: z.string(),
      imageCount: z.number(),
      at: z.number().optional(),
      reply: z.string().optional(),
      /** Who sent it when that was not the person; empty where the computer does not know. */
      senders: z
        .array(
          z.object({
            name: z.string().nullable().catch(null),
            party: z.object({ address: z.string() }),
            agent: z.string().optional().catch(undefined)
          })
        )
        .optional()
        .catch([])
    })
  ),
  omittedEntries: z.number()
})

export type MobileSessionPrompts = z.output<typeof promptsSchema>
export type MobileSessionPrompt = MobileSessionPrompts['entries'][number]

export const sessionPromptsRead = bindDeferredRpcOperation(
  defineRpcOperation({
    name: 'agentSession.prompts',
    method: 'agentSession.conversationOutline',
    acceptance: 'require-result-or-throw-message',
    barrier: 'after-caller-barrier',
    read: rpcResultVariant('session-prompts', promptsSchema)
  })
)

/** Every prompt of a chat, other agents' too; an older computer refuses those and lists only the person's. */
export async function readSessionPrompts(
  client: RpcClient,
  sessionId: string
): Promise<MobileSessionPrompts> {
  const read = (params: { sessionId: string; agentMessages?: boolean }) =>
    sessionPromptsRead.request(client, params).then(sessionPromptsRead.interpret)
  return read({ sessionId, agentMessages: true }).catch(() => read({ sessionId }))
}
