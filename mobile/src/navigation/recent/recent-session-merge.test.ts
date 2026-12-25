import { QueryClient } from '@tanstack/react-query'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { hostWorktreeCatalogKey } from '../../host-screen/catalog/host-list-queries'
import { noteHostPanes, parseOpenPanes } from './recent-open-panes'
import { arrangeRecentPins } from './recent-pin-arrange'
import { recentSessionFacts } from './recent-row-status'
import { mergeRecentSessions } from './recent-session-merge'
import type { RecentScreen } from './recent-screen-rows'
import type { RecentItem } from './RecentScreenRow'
import { recentEntryAt, type RecentReads } from './use-recent-agent-reads'

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: { getItem: async () => null, setItem: async () => {}, removeItem: async () => {} }
}))

vi.mock('react-native', () => ({
  Platform: { OS: 'android', select: () => undefined },
  AppState: { addEventListener: () => ({ remove: () => {} }), currentState: 'active' },
  StyleSheet: { create: (styles: object) => styles, hairlineWidth: 1 },
  NativeModules: {}
}))

const pane = (n: number) => `tab${n}:${n}2222222-2222-4222-8222-222222222222`
const NOW = Date.now()

/** A terminal tab as a computer lists it, its agent running session `id`. */
const tab = (n: number, id: string | null, more: object = {}) => ({
  type: 'terminal',
  status: 'ready',
  id: `tab${n}::x`,
  parentTabId: `tab${n}`,
  leafId: pane(n).split(':')[1],
  ...(id
    ? { agentStatus: { agentType: 'claude', updatedAt: n, providerSession: { id }, ...more } }
    : {})
})

const row = (n: number, more: Partial<RecentScreen> = {}): RecentItem => ({
  entry: {
    kind: 'agent',
    title: 'same name',
    hostId: 'h',
    targetId: 'w',
    paneKey: pane(n),
    at: NOW - 10_000 + n,
    ...more
  },
  recorded: true
})

let reads: RecentReads
beforeEach(() => {
  reads = { queryClient: new QueryClient(), revision: 0, relayed: {} }
  noteHostPanes('h', null)
  noteHostPanes('h2', null)
})

/** One read of a computer: its open tabs by workspace, and the panes its agent list names. */
function tell(hostId: string, tabs: Record<string, object[]>, agents: string[] = [], at = NOW) {
  noteHostPanes(
    hostId,
    parseOpenPanes({
      at,
      result: {
        snapshots: Object.entries(tabs).map(([worktree, list]) => ({ worktree, tabs: list }))
      }
    })
  )
  reads.queryClient.setQueryData(hostWorktreeCatalogKey(hostId), {
    worktrees: ['w', 'w2'].map((worktreeId) => ({
      worktreeId,
      displayName: `name-${worktreeId}`,
      liveTerminalCount: tabs[worktreeId]?.length ?? 0,
      agents: worktreeId === 'w' ? agents.map((paneKey) => ({ paneKey, parentPaneKey: null })) : []
    }))
  })
}

const facts = (item: RecentItem) => recentSessionFacts(reads, item.entry, NOW)
const merge = (...items: RecentItem[]) =>
  mergeRecentSessions(
    items,
    (entry) => recentSessionFacts(reads, entry, NOW),
    (entry, at) => recentEntryAt(reads, entry, at)
  )
const shown = (items: RecentItem[]) => items.map(({ entry }) => entry.paneKey)

describe('one row per session', () => {
  it('shows a session opened in several tabs once, at the running tab active last', () => {
    tell('h', { w: [tab(1, 'a', { resumeRetired: true }), tab(2, 'a'), tab(3, 'a')] })
    const [item, ...others] = merge(row(1), row(2), row(3), row(1, { kind: 'terminal' }))
    expect(others).toEqual([])
    expect(item!.entry.paneKey).toBe(pane(3))
    expect(item!.merged).toHaveLength(4)
  })

  it('opens the tab the session runs in though Recent never listed that tab', () => {
    tell('h', { w: [tab(1, 'a', { resumeRetired: true })], w2: [tab(5, 'a')] })
    const [item] = merge(row(1, { subtitle: 'name-w', path: '/w' }))
    expect(item!.entry).toMatchObject({
      targetId: 'w2',
      paneKey: pane(5),
      subtitle: 'name-w2',
      title: 'same name'
    })
    expect(item!.entry.path).toBeUndefined()
  })

  it('never merges by name, across computers, or without a known id', () => {
    tell('h', { w: [tab(1, 'a'), tab(2, 'b'), tab(7, null)] })
    tell('h2', { w: [tab(1, 'a')] })
    const items = merge(row(1), row(2), row(7), row(4), row(1, { hostId: 'h2' }))
    expect(shown(items)).toEqual([pane(1), pane(2), pane(7), pane(4), pane(1)])
  })

  it('keeps the pin of any of its rows, once', () => {
    tell('h', { w: [tab(1, 'a', { resumeRetired: true }), tab(2, 'a')] })
    const pins = [row(1).entry, row(2).entry]
    const { pinned, rest } = arrangeRecentPins(merge(row(1), row(2)), pins)
    expect(pinned.map(({ item }) => item.entry.paneKey)).toEqual([pane(2)])
    expect(rest).toEqual([])
  })
})

describe('Closed', () => {
  it('is said only of a session its computer lists nowhere', () => {
    tell('h', { w: [tab(1, 'a'), tab(2, 'b', { resumeRetired: true }), tab(3, null)] }, [pane(6)])
    expect(facts(row(1)).state).toBe('open')
    // Left behind by its agent, as the host marks it or as a bare shell.
    expect(facts(row(2)).state).toBe('ended')
    expect(facts(row(3)).state).toBe('ended')
    expect(facts(row(3, { kind: 'terminal' })).state).toBe('open')
    expect(facts(row(4)).state).toBe('closed')
    // Its tab is missing, but its agent still reports.
    expect(facts(row(6)).state).toBe('open')
  })

  it('is not said while the computer’s word is missing, old or older than the row', () => {
    expect(facts(row(4)).state).toBeUndefined()
    tell('h', { w: [tab(1, 'a')] }, [], NOW - 120_000)
    expect(facts(row(4)).state).toBeUndefined()
    tell('h', { w: [tab(1, 'a')] })
    expect(facts(row(4, { at: NOW + 1 })).state).toBeUndefined()
    expect(facts(row(4, { executionHost: 'server' })).state).toBeUndefined()
    noteHostPanes('h', null)
    expect(facts(row(4)).state).toBeUndefined()
  })

  it('is not said of a workspace with live terminals whose tabs were not told', () => {
    tell('h', { w: [tab(1, 'a')] })
    noteHostPanes('h', parseOpenPanes({ at: NOW, result: { snapshots: [] } }))
    expect(facts(row(4)).state).toBeUndefined()
    expect(facts(row(4, { targetId: 'w2' })).state).toBe('closed')
  })
})
