import * as z from 'zod'
import {
  buildDefaultGitHistoryColorMap,
  buildGitHistoryViewModels,
  getGitHistoryItemLaneIndex,
  type GitHistoryItemViewModel
} from '../../../../src/shared/git/history/git-history-graph'
import type {
  GitHistoryGraphColorId,
  GitHistoryItem,
  GitHistoryItemRef
} from '../../../../src/shared/git/history/git-history-types'
import { salvagedOptional, salvagingArray } from '../../../../src/shared/validation/zod-salvage'
import type { UnvalidatedRpcRequestPort } from '../../transport/rpc/unvalidated-rpc-request-port'

export const MOBILE_GIT_GRAPH_PAGE_SIZE = 50

const refSchema = z.looseObject({
  id: z.string(),
  name: z.string(),
  revision: z.string().optional(),
  category: z.string().optional()
})

const itemSchema = z.looseObject({
  id: z.string(),
  parentIds: z.array(z.string()),
  subject: z.string().optional(),
  message: salvagedOptional('message', z.string()),
  displayId: z.string().optional(),
  author: z.string().optional(),
  authorEmail: z.string().optional(),
  timestamp: z.number().nullish(),
  references: salvagedOptional('references', salvagingArray(refSchema))
})

const pageSchema = z.looseObject({
  items: salvagingArray(itemSchema),
  hasMore: salvagedOptional('hasMore', z.boolean()),
  historyToken: salvagedOptional('historyToken', z.string()),
  historyChanged: salvagedOptional('historyChanged', z.boolean()),
  skip: salvagedOptional('skip', z.number()),
  currentRef: salvagedOptional('currentRef', refSchema),
  remoteRef: salvagedOptional('remoteRef', refSchema),
  baseRef: salvagedOptional('baseRef', refSchema)
})

export type MobileGitGraphPage = z.output<typeof pageSchema>
export type MobileGitGraphRef = z.output<typeof refSchema>

export type MobileGitGraphPages = {
  items: GitHistoryItem[]
  hasMore: boolean
  historyToken?: string
  currentRef?: GitHistoryItemRef
  remoteRef?: GitHistoryItemRef
  baseRef?: GitHistoryItemRef
}

function toItem(item: z.output<typeof itemSchema>): GitHistoryItem {
  return {
    id: item.id,
    parentIds: item.parentIds,
    subject: item.subject ?? '',
    message: item.message ?? item.subject ?? '',
    displayId: item.displayId,
    author: item.author,
    authorEmail: item.authorEmail,
    timestamp: item.timestamp ?? undefined,
    references: item.references as GitHistoryItemRef[] | undefined
  }
}

export class MobileGitGraphHistoryChangedError extends Error {}

/** Which refs the graph walks: every ref, or the named branches. */
export type MobileGitGraphRefs = 'all' | readonly string[]

// git.history caps a ref list at 1000 names.
const MAX_GRAPH_REFS = 1000

export async function fetchMobileGitGraphPage(
  client: UnvalidatedRpcRequestPort,
  worktreeId: string,
  previous: MobileGitGraphPages | null,
  refs: MobileGitGraphRefs = 'all'
): Promise<MobileGitGraphPages> {
  const response = await client.sendRequest('git.history', {
    worktree: `id:${worktreeId}`,
    refs: refs === 'all' ? 'all' : refs.slice(0, MAX_GRAPH_REFS),
    limit: MOBILE_GIT_GRAPH_PAGE_SIZE,
    skip: previous?.items.length ?? 0,
    ...(previous?.historyToken ? { historyToken: previous.historyToken } : {})
  })
  if (!response.ok) {
    throw new Error(response.error?.message || 'Failed to load Git history')
  }
  const page = pageSchema.parse((response as { result: unknown }).result)
  if (page.historyChanged) {
    throw new MobileGitGraphHistoryChangedError('History changed')
  }
  const seen = new Set(previous?.items.map((item) => item.id))
  const fresh = page.items.filter((item) => !seen.has(item.id)).map(toItem)
  // Hosts that ignore skip would repeat page one forever; stop paging once a page adds nothing.
  const canPage = page.skip !== undefined && fresh.length > 0
  return {
    items: previous ? [...previous.items, ...fresh] : fresh,
    hasMore: canPage && page.hasMore === true,
    historyToken: page.historyToken ?? previous?.historyToken,
    currentRef: (page.currentRef as GitHistoryItemRef | undefined) ?? previous?.currentRef,
    remoteRef: (page.remoteRef as GitHistoryItemRef | undefined) ?? previous?.remoteRef,
    baseRef: (page.baseRef as GitHistoryItemRef | undefined) ?? previous?.baseRef
  }
}

export function buildMobileGitGraphRows(
  pages: MobileGitGraphPages,
  { showRemotes = true }: { showRemotes?: boolean } = {}
): GitHistoryItemViewModel[] {
  // Remote branches off: their badges go too, though the upstream still colours its lane.
  const items = showRemotes
    ? pages.items
    : pages.items.map((item) =>
        item.references?.some((ref) => ref.id.startsWith('refs/remotes/'))
          ? {
              ...item,
              references: item.references.filter((ref) => !ref.id.startsWith('refs/remotes/'))
            }
          : item
      )
  return buildGitHistoryViewModels(
    items,
    buildDefaultGitHistoryColorMap(pages),
    pages.currentRef,
    pages.remoteRef,
    pages.baseRef
  )
}

/** How many lanes fit the graph column: a share of the row, never fewer than 3 nor more than 12. */
export function mobileGitGraphMaxLanes(screenWidth: number, laneWidth: number): number {
  return Math.max(3, Math.min(12, Math.floor((screenWidth * 0.32) / laneWidth) - 1))
}

/** Wide enough for the rows' own lanes and no wider than the lanes that fit. */
export function mobileGitGraphColumnWidth(
  rows: readonly GitHistoryItemViewModel[],
  laneWidth: number,
  maxLanes: number
): number {
  let lanes = 1
  for (const row of rows) {
    lanes = Math.max(lanes, row.inputSwimlanes.length, row.outputSwimlanes.length)
  }
  return laneWidth * Math.min(lanes + 1, maxLanes + 1)
}

/** The older commit on the selected one's branch: its first parent. */
export function previousCommitOnBranch(
  rows: readonly GitHistoryItemViewModel[],
  index: number
): string | null {
  return rows[index]?.historyItem.parentIds[0] ?? null
}

/** The newer commit on the selected one's branch: a child whose first parent it is, same lane first. */
export function nextCommitOnBranch(
  rows: readonly GitHistoryItemViewModel[],
  index: number
): number {
  const row = rows[index]
  if (!row) {
    return -1
  }
  const lane = getGitHistoryItemLaneIndex(row)
  let fallback = -1
  for (let i = index - 1; i >= 0; i--) {
    const candidate = rows[i]!
    if (candidate.historyItem.parentIds[0] !== row.historyItem.id) {
      continue
    }
    if (getGitHistoryItemLaneIndex(candidate) === lane) {
      return i
    }
    if (fallback === -1) {
      fallback = i
    }
  }
  return fallback
}

export type MobileGitRefKind = 'local' | 'remote' | 'tag' | 'head' | 'other'

export function mobileGitRefKind(ref: Pick<GitHistoryItemRef, 'id'>): MobileGitRefKind {
  if (ref.id.startsWith('refs/heads/')) {
    return 'local'
  }
  if (ref.id.startsWith('refs/remotes/')) {
    return 'remote'
  }
  if (ref.id.startsWith('refs/tags/')) {
    return 'tag'
  }
  return ref.id === 'HEAD' ? 'head' : 'other'
}

/** `origin/feature/x` → remote `origin`, branch `feature/x`. */
export function splitRemoteBranch(name: string): { remote: string; branch: string } | null {
  const slash = name.indexOf('/')
  return slash <= 0 ? null : { remote: name.slice(0, slash), branch: name.slice(slash + 1) }
}

const LIGHT: Record<GitHistoryGraphColorId, string> = {
  'git-graph-ref': '#007acc',
  'git-graph-remote-ref': '#b66dff',
  'git-graph-base-ref': '#ea5c00',
  'git-graph-lane-1': '#ffb000',
  'git-graph-lane-2': '#dc267f',
  'git-graph-lane-3': '#994f00',
  'git-graph-lane-4': '#40b0a6',
  'git-graph-lane-5': '#b66dff'
}

const DARK: Record<GitHistoryGraphColorId, string> = {
  ...LIGHT,
  'git-graph-ref': '#3794ff',
  'git-graph-lane-3': '#ce9178'
}

// The desktop's git-graph tokens (main.css), so a branch keeps its colour across devices.
export function mobileGitGraphColor(color: GitHistoryGraphColorId, scheme: 'light' | 'dark') {
  return (scheme === 'dark' ? DARK : LIGHT)[color]
}
