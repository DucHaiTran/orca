/** What grouping needs from one Recent row, on the phone or the desktop. */
export type RecentRowFacts = {
  hostId: string
  at: number
  /** A bot chat or a bot group room. */
  isBot: boolean
  /** The git repo's name, when known. */
  repo?: string | null
}

export type RecentGroupKind = 'repo' | 'bots' | 'other'

export type RecentGroup<T> = {
  key: string
  kind: RecentGroupKind
  /** The repo's name; empty for the bots and the rest, which take a translated label. */
  label: string
  items: T[]
}

export type RecentComputer<T> = { hostId: string; groups: RecentGroup<T>[] }

const KIND_ORDER: Record<RecentGroupKind, number> = { bots: 0, repo: 1, other: 2 }

function groupOf(facts: RecentRowFacts): { key: string; kind: RecentGroupKind; label: string } {
  if (facts.isBot) {
    return { key: '\0bots', kind: 'bots', label: '' }
  }
  return facts.repo
    ? { key: `repo\0${facts.repo.toLowerCase()}`, kind: 'repo', label: facts.repo }
    : { key: '\0other', kind: 'other', label: '' }
}

/**
 * Rows by computer, then the computer's bots, its repos and the rest; computers and repos are ordered by
 * their newest row, and each group lists newest first.
 */
export function groupRecentByComputer<T>(
  items: readonly T[],
  factsOf: (item: T) => RecentRowFacts
): RecentComputer<T>[] {
  const computers = new Map<string, Map<string, RecentGroup<T>>>()
  for (const item of [...items].sort((a, b) => factsOf(b).at - factsOf(a).at)) {
    const facts = factsOf(item)
    const { key, kind, label } = groupOf(facts)
    let groups = computers.get(facts.hostId)
    if (!groups) {
      groups = new Map()
      computers.set(facts.hostId, groups)
    }
    let group = groups.get(key)
    if (!group) {
      group = { key, kind, label, items: [] }
      groups.set(key, group)
    }
    group.items.push(item)
  }
  return [...computers].map(([hostId, groups]) => ({
    hostId,
    // A stable sort keeps the newest-first order within each kind.
    groups: [...groups.values()].sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind])
  }))
}

/** Rows by repo across computers, the repo with the newest row first; rows without one come last. */
export function groupRecentByRepo<T>(
  items: readonly T[],
  factsOf: (item: T) => RecentRowFacts
): RecentGroup<T>[] {
  const groups = new Map<string, RecentGroup<T>>()
  for (const item of [...items].sort((a, b) => factsOf(b).at - factsOf(a).at)) {
    const { key, kind, label } = groupOf(factsOf(item))
    const group = groups.get(key) ?? { key, kind, label, items: [] }
    groups.set(key, group)
    group.items.push(item)
  }
  return [...groups.values()].sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind])
}

/** Every computer's bot chats and rooms, newest first, then the rest, newest first. */
export function splitRecentBots<T>(
  items: readonly T[],
  factsOf: (item: T) => RecentRowFacts
): { bots: T[]; rest: T[] } {
  const sorted = [...items].sort((a, b) => factsOf(b).at - factsOf(a).at)
  return {
    bots: sorted.filter((item) => factsOf(item).isBot),
    rest: sorted.filter((item) => !factsOf(item).isBot)
  }
}
