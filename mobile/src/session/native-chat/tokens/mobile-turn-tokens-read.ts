import * as z from 'zod'
import type { AiVaultTurnTokensResult } from '../../../../../src/shared/ai-vault/contracts/ai-vault-turn-tokens'
import { bindDeferredRpcOperation, defineRpcOperation } from '../../../transport/rpc/rpc-operation'
import { rpcResultVariant } from '../../../transport/rpc/rpc-operation-result-reader'

const countsSchema = z.object({
  input: z.number(),
  cacheWrite: z.number(),
  cacheRead: z.number(),
  output: z.number()
})
const useSchema = z.object({
  calls: z.number(),
  tokens: countsSchema,
  models: z.array(z.object({ model: z.string().optional(), effort: z.string().optional() }))
})
const subagentsSchema = useSchema.extend({ agents: z.number() }).optional()
const compactionSchema = z.object({
  trigger: z.string().optional(),
  tokensBefore: z.number().optional(),
  tokensAfter: z.number().optional(),
  estimated: countsSchema.optional()
})
const resultSchema: z.ZodType<AiVaultTurnTokensResult> = z.object({
  turns: z.array(
    z.object({
      id: z.string(),
      main: useSchema,
      subagents: subagentsSchema,
      compactions: z.array(compactionSchema).optional(),
      contextTokens: z.number().optional()
    })
  ),
  session: z
    .object({
      main: useSchema,
      subagents: subagentsSchema,
      compactions: z.number(),
      unlisted: countsSchema.optional(),
      contextTokens: z.number().optional(),
      contextWindowTokens: z.number().optional()
    })
    .nullable()
})

/** What a session's turns spent; a computer with an older Orca refuses it. */
export const turnTokensRead = bindDeferredRpcOperation(
  defineRpcOperation({
    name: 'aiVault.turn-tokens',
    method: 'aiVault.turnTokens',
    acceptance: 'require-result-or-throw-message',
    barrier: 'after-caller-barrier',
    read: rpcResultVariant('turn-tokens', resultSchema)
  })
)
