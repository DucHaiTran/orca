import { z } from 'zod'
import { lazyZodSchema } from '../../schema/lazy-zod-schema'
import { isValidGitRemoteName } from '../../git/graph/git-remote-name'
import { FullGitObjectId, WorktreeSelector } from './git-core-params'

function hasControlCharacter(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i)
    if (code < 0x20 || code === 0x7f) {
      return true
    }
  }
  return false
}

// Never let a name reach git argv as a flag, and keep it one argv token without control characters.
const GitRefName = lazyZodSchema(() =>
  z
    .string()
    .trim()
    .min(1)
    .max(255)
    .refine((value) => !value.startsWith('-'), 'Name must not start with -')
    .refine((value) => !hasControlCharacter(value) && !/[\s~^:?*[\\]/.test(value), 'Invalid name')
)

// A name git will write, so a bad one is refused before it reaches the config.
const NewGitRemoteName = lazyZodSchema(() =>
  z.string().trim().min(1).max(255).refine(isValidGitRemoteName, 'Invalid remote name')
)

const GitRemoteUrl = lazyZodSchema(() =>
  z
    .string()
    .trim()
    .min(1)
    .max(2048)
    .refine((value) => !value.startsWith('-'), 'URL must not start with -')
    .refine((value) => !hasControlCharacter(value), 'Invalid URL')
)

export const GitGraphOperationSchema = lazyZodSchema(() =>
  z.discriminatedUnion('kind', [
    z.object({
      kind: z.literal('reset'),
      commitId: FullGitObjectId,
      mode: z.enum(['soft', 'mixed', 'hard'])
    }),
    z.object({ kind: z.literal('merge'), ref: GitRefName, noFastForward: z.boolean().optional() }),
    z.object({ kind: z.literal('rebase'), ref: GitRefName }),
    z.object({
      kind: z.literal('createTag'),
      name: GitRefName,
      commitId: FullGitObjectId,
      message: z.string().max(10_000).optional()
    }),
    z.object({ kind: z.literal('deleteTag'), name: GitRefName }),
    z.object({ kind: z.literal('pushTag'), name: GitRefName, remote: GitRefName }),
    z.object({ kind: z.literal('deleteBranch'), name: GitRefName, force: z.boolean().optional() }),
    z.object({ kind: z.literal('deleteRemoteBranch'), remote: GitRefName, name: GitRefName }),
    z.object({ kind: z.literal('renameBranch'), name: GitRefName, newName: GitRefName }),
    z.object({ kind: z.literal('fetchAll'), prune: z.boolean().optional() }),
    z.object({ kind: z.literal('addRemote'), name: NewGitRemoteName, url: GitRemoteUrl }),
    z.object({
      kind: z.literal('setRemoteUrl'),
      name: GitRefName,
      url: GitRemoteUrl,
      push: z.boolean().optional()
    }),
    z.object({ kind: z.literal('renameRemote'), name: GitRefName, newName: NewGitRemoteName }),
    z.object({ kind: z.literal('removeRemote'), name: GitRefName })
  ])
)

export type GitGraphOperation = z.output<typeof GitGraphOperationSchema>

export const GitGraphOperationParams = lazyZodSchema(() =>
  WorktreeSelector.extend({ operation: GitGraphOperationSchema })
)

export const GitGraphQuerySchema = lazyZodSchema(() =>
  z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('remotes') }),
    z.object({ kind: z.literal('branches') }),
    z.object({ kind: z.literal('repoIdentity') }),
    z.object({
      kind: z.literal('forkPoint'),
      after: FullGitObjectId.nullable().optional(),
      older: z.boolean().optional()
    })
  ])
)

export type GitGraphQuery = z.output<typeof GitGraphQuerySchema>

export const GitGraphQueryParams = lazyZodSchema(() =>
  WorktreeSelector.extend({ query: GitGraphQuerySchema })
)
