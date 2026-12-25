import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { RpcResponse } from '../transport/rpc/rpc-wire-types'
import { findRunningHistoryTerminal, noteResumedHistorySession } from './running-history-session'

const LEAF = '22222222-2222-4222-8222-222222222222'
const session = { id: 'row', agent: 'claude', sessionId: 'a', filePath: '/t/a.jsonl' } as const

const tab = (tabId: string) => ({
  type: 'terminal',
  id: `${tabId}::${LEAF}`,
  parentTabId: tabId,
  leafId: LEAF,
  terminal: `term-${tabId}`,
  title: 'same name'
})
const INVENTORY = {
  snapshots: [
    { worktree: 'here', tabs: [tab('one'), { type: 'file', id: 'f' }] },
    { worktree: 'elsewhere', tabs: [tab('two'), { ...tab('gone'), terminal: null }] }
  ]
}

function host(running: unknown) {
  return {
    sendRequest: async (method: string) => {
      const result = method === 'aiVault.runningPanes' ? running : INVENTORY
      return (result
        ? { ok: true, result }
        : {
            ok: false,
            error: { code: 'method_not_found', message: method }
          }) as unknown as RpcResponse
    }
  }
}

const panes = (...tabIds: string[]) => ({ paneKeys: tabIds.map((tabId) => `${tabId}:${LEAF}`) })

describe('findRunningHistoryTerminal', () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())

  it('goes to the terminal that runs the session, in another workspace too', async () => {
    expect(await findRunningHistoryTerminal(host(panes('one')), 'h', session)).toMatchObject({
      worktreeId: 'here',
      resumed: { terminal: 'term-one' }
    })
    expect(await findRunningHistoryTerminal(host(panes('two', 'one')), 'h', session)).toMatchObject(
      { worktreeId: 'elsewhere', resumed: { terminal: 'term-two' } }
    )
  })

  it('resumes when only a leftover tab, no open terminal, or an older host answers', async () => {
    expect(await findRunningHistoryTerminal(host(panes()), 'h', session)).toBeNull()
    expect(await findRunningHistoryTerminal(host(panes('gone')), 'h', session)).toBeNull()
    expect(await findRunningHistoryTerminal(host(null), 'h', session)).toBeNull()
    const failing = { sendRequest: () => Promise.reject(new Error('timeout')) }
    expect(await findRunningHistoryTerminal(failing, 'h', session)).toBeNull()
  })

  it('sends a second tap to the terminal the first one just made, for a short while', async () => {
    noteResumedHistorySession('h', session, tab('one'))
    const read = (hostId: string) => findRunningHistoryTerminal(host(panes()), hostId, session)
    expect(await read('h')).toMatchObject({ resumed: { terminal: 'term-one' } })
    expect(await read('other-computer')).toBeNull()
    vi.advanceTimersByTime(20_000)
    expect(await read('h')).toBeNull()
  })
})
