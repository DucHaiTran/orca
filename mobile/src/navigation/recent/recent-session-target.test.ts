import { expect, it } from 'vitest'
import { publishRecentLiveSessions, type RecentLiveSession } from './recent-live-sessions'
import type { RecentScreen } from './recent-screen-rows'
import { recentSessionMayBeOpen, sessionTargetOf } from './recent-session-target'

const entry = (extra: Partial<RecentScreen> = {}): RecentScreen => ({
  kind: 'agent',
  title: 'Session',
  hostId: 'read-host',
  targetId: 'w1',
  paneKey: 'p1',
  at: 1,
  ...extra
})

it('offers Close only for a session that may still be open', () => {
  const live = { ...entry(), workspace: 'w', paneKey: 'p1' } as RecentLiveSession
  publishRecentLiveSessions('read-host', [live])

  expect(recentSessionMayBeOpen({ entry: entry(), recorded: true, live }, false)).toBe(true)
  // Read, and no longer there.
  expect(recentSessionMayBeOpen({ entry: entry({ paneKey: 'gone' }), recorded: true }, false)).toBe(
    false
  )
  // Never read: unknown until the agent list says it closed.
  const elsewhere = { entry: entry({ hostId: 'unread-host' }), recorded: true }
  expect(recentSessionMayBeOpen(elsewhere, false)).toBe(true)
  expect(recentSessionMayBeOpen(elsewhere, true)).toBe(false)

  for (const kind of ['bot', 'group', 'files', 'gitGraph', 'repo'] as const) {
    expect(sessionTargetOf({ entry: entry({ kind }), recorded: true })).toBeUndefined()
  }
})
