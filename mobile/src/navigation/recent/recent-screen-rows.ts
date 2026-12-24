// Recent's rows as stored: their shape, key, parsing and merge, apart from the list's state.
export const RECENT_SCREENS_LIMIT = 50

export type RecentScreenKind =
  | 'agent'
  | 'terminal'
  | 'bot'
  | 'workspace'
  | 'files'
  | 'agentHistory'
  | 'gitGraph'
  | 'group'
  /** A repo kept in the list after its rows are gone, until it is removed. */
  | 'repo'

/** Recorded once, but listed under their repo's menu rather than as rows. */
export const REPO_SCREEN_KINDS: ReadonlySet<RecentScreenKind> = new Set([
  'agentHistory',
  'gitGraph'
])

export type RecentScreen = {
  kind: RecentScreenKind
  title: string
  /** The workspace or bot the screen belongs to. */
  subtitle?: string
  hostId: string
  /** A workspace id, or a bot group's id for `group`. */
  targetId: string
  paneKey?: string
  executionHost?: string
  /** The agent's id, for its logo once the session is gone. */
  agentType?: string
  /** The workspace folder on its computer, for Copy path. */
  path?: string
  /** The git repo the workspace belongs to, for the grouped list. */
  repo?: string
  /** A bot chat's bot, for its picture once the bot list is gone. */
  botId?: string
  botAvatar?: string
  /** The bot that owns the session's workspace. */
  botOwnerId?: string
  /** A Claude chat in code mode, for its badge once the session is gone. */
  codeMode?: true
  /** A pinned session whose history was deleted from here. */
  deleted?: true
  at: number
}

const KINDS: ReadonlySet<string> = new Set<RecentScreenKind>([
  'agent',
  'terminal',
  'bot',
  'workspace',
  'files',
  'agentHistory',
  'gitGraph',
  'group',
  'repo'
])
const OPTIONAL_TEXT = ['repo', 'botId', 'botAvatar', 'botOwnerId'] as const
const MAX_TEXT = 1024

export function recentScreenKey(
  entry: Pick<RecentScreen, 'kind' | 'hostId' | 'targetId' | 'paneKey' | 'repo'>
) {
  if (entry.kind === 'repo') {
    return ['repo', entry.hostId, (entry.repo ?? entry.targetId).toLowerCase()].join('\0')
  }
  // Tabs of one workspace share a route; the pane tells an agent from a terminal beside it.
  return [entry.kind, entry.hostId, entry.targetId, entry.paneKey ?? ''].join('\0')
}

function readEntry(value: unknown): RecentScreen | null {
  if (!value || typeof value !== 'object') {
    return null
  }
  const v = value as Record<string, unknown>
  const text = (key: string) =>
    typeof v[key] === 'string' && (v[key] as string).length > 0
      ? (v[key] as string).slice(0, MAX_TEXT)
      : undefined
  const kind = text('kind')
  const title = text('title')
  const hostId = text('hostId')
  const targetId = typeof v.targetId === 'string' ? v.targetId : undefined
  if (!kind || !KINDS.has(kind) || !title || !hostId || !targetId) {
    return null
  }
  const subtitle = text('subtitle')
  const paneKey = text('paneKey')
  const executionHost = text('executionHost')
  const path = text('path')
  const agentType = text('agentType')
  // Tab-less workspace rows reopened whichever tab was active; nothing records them any more.
  if (kind === 'workspace' && !paneKey) {
    return null
  }
  const repo = text('repo')
  // Agent history and Git Graph rows were listed before; their repo stays.
  if (REPO_SCREEN_KINDS.has(kind as RecentScreenKind) || kind === 'repo') {
    return repo ? repoMarker({ hostId, targetId, repo, path, at: v.at }) : null
  }
  const optional = Object.fromEntries(
    OPTIONAL_TEXT.flatMap((key) => {
      const value = text(key)
      return value ? [[key, value]] : []
    })
  )
  return {
    kind: kind as RecentScreenKind,
    title,
    hostId,
    targetId,
    at: typeof v.at === 'number' && Number.isFinite(v.at) ? v.at : 0,
    ...(subtitle ? { subtitle } : {}),
    ...(paneKey ? { paneKey } : {}),
    ...(executionHost ? { executionHost } : {}),
    ...(path ? { path } : {}),
    ...(agentType ? { agentType } : {}),
    ...(v.codeMode === true ? { codeMode: true as const } : {}),
    ...(v.deleted === true ? { deleted: true as const } : {}),
    ...optional
  }
}

export function repoMarker(args: {
  hostId: string
  targetId: string
  repo: string
  path?: string
  at?: unknown
}): RecentScreen {
  return {
    kind: 'repo',
    title: args.repo,
    hostId: args.hostId,
    targetId: args.targetId,
    repo: args.repo,
    ...(args.path ? { path: args.path } : {}),
    at: typeof args.at === 'number' && Number.isFinite(args.at) ? args.at : 0
  }
}

/** Newest first, one row per screen, at most RECENT_SCREENS_LIMIT rows and as many kept repos. */
export function mergeRecentScreens(
  head: readonly RecentScreen[],
  tail: readonly RecentScreen[]
): RecentScreen[] {
  const seen = new Set<string>()
  const next: RecentScreen[] = []
  let rows = 0
  let repos = 0
  for (const entry of [...head, ...tail].sort((a, b) => b.at - a.at)) {
    const key = recentScreenKey(entry)
    if (seen.has(key)) {
      continue
    }
    seen.add(key)
    // Kept repos count apart, so a busy day of sessions does not push a quiet repo out.
    if (entry.kind === 'repo' ? repos < RECENT_SCREENS_LIMIT : rows < RECENT_SCREENS_LIMIT) {
      next.push(entry)
      if (entry.kind === 'repo') {
        repos += 1
      } else {
        rows += 1
      }
    }
  }
  return next
}

export function parseRecentScreens(raw: string | null): RecentScreen[] {
  return mergeRecentScreens(parseRecentEntries(raw), [])
}

/** The stored rows in their stored order. */
export function parseRecentEntries(raw: string | null): RecentScreen[] {
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : null
    return Array.isArray(parsed)
      ? parsed.map(readEntry).filter((entry): entry is RecentScreen => entry !== null)
      : []
  } catch {
    return []
  }
}
