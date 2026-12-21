import * as z from 'zod'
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
      reply: z.string().optional()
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
