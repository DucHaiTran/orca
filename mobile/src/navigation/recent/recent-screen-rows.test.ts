import { describe, expect, it } from 'vitest'
import { mergeRecentScreens, parseRecentScreens, type RecentScreen } from './recent-screen-rows'

const row = (at: number, extra: Partial<RecentScreen> = {}): RecentScreen => ({
  kind: 'agent',
  title: `Session ${at}`,
  hostId: 'h1',
  targetId: `w${at}`,
  paneKey: `p${at}`,
  at,
  ...extra
})

describe('recent screen rows', () => {
  it('turns stored Agent history and Git Graph rows into one kept repo, and drops them without one', () => {
    const parsed = parseRecentScreens(
      JSON.stringify([
        { kind: 'gitGraph', title: 'Git Graph', hostId: 'h1', targetId: 'w1', repo: 'Orca', at: 3 },
        {
          kind: 'agentHistory',
          title: 'History',
          hostId: 'h1',
          targetId: 'w2',
          repo: 'orca',
          at: 2
        },
        { kind: 'gitGraph', title: 'Git Graph', hostId: 'h1', targetId: 'w3', at: 1 },
        { ...row(4), codeMode: true }
      ])
    )
    expect(parsed.map((entry) => [entry.kind, entry.repo ?? null])).toEqual([
      ['agent', null],
      ['repo', 'Orca']
    ])
    expect(parsed[0]?.codeMode).toBe(true)
  })

  it('keeps repos apart from rows, so many sessions never push a repo out', () => {
    const rows = Array.from({ length: 60 }, (_, index) => row(100 + index))
    const repo = { ...row(1), kind: 'repo' as const, repo: 'quiet', paneKey: undefined }
    const merged = mergeRecentScreens(rows, [repo])
    expect(merged.filter((entry) => entry.kind === 'repo')).toEqual([repo])
    expect(merged.filter((entry) => entry.kind !== 'repo')).toHaveLength(50)
  })
})
