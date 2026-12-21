import { describe, expect, it } from 'vitest'
import type { RpcClient } from '../../transport/rpc/rpc-client-contract'
import { deleteListedSessionHistory, type SessionMenuTarget } from './session-menu-operations'

const LEAF = '7f0c3b8e-2d4a-4c1b-9e5f-0a1b2c3d4e5f'
const PANE = `tab-1:${LEAF}`

function fakeHost(closeRefused: boolean) {
  const calls: string[] = []
  const results: Record<string, unknown> = {
    'session.tabs.listAll': {
      snapshots: [
        {
          tabs: [
            {
              type: 'terminal',
              id: 'tab-1',
              leafId: LEAF,
              agentStatus: { agentType: 'claude', providerSession: { id: 'abc-123' } }
            }
          ]
        }
      ]
    },
    'aiVault.sessionDetails': {
      agent: 'claude',
      sessionId: 'abc-123',
      sizeBytes: 1,
      lastPromptAt: null,
      lastActivityAt: null,
      codeMode: null,
      filePath: '/home/me/.claude/projects/x/abc-123.jsonl'
    },
    'session.tabs.close': closeRefused ? { refused: true } : { closed: true },
    'aiVault.deleteSession': { outcome: 'deleted', agent: 'claude' }
  }
  const client = {
    sendRequest: async (method: string) => {
      calls.push(method)
      return { id: '1', ok: true, result: results[method], _meta: { runtimeId: 'r' } }
    }
  } as unknown as RpcClient
  return { client, calls }
}

const target: SessionMenuTarget = {
  hostId: 'h',
  worktreeId: 'w',
  paneKey: PANE,
  title: 'Claude',
  kind: 'terminal',
  agentType: 'claude',
  open: true
}

describe('deleteListedSessionHistory', () => {
  it('closes the running session before its transcript is deleted', async () => {
    const { client, calls } = fakeHost(false)
    expect(await deleteListedSessionHistory(client, target)).toBe('deleted')
    expect(calls.indexOf('session.tabs.close')).toBeGreaterThan(-1)
    expect(calls.indexOf('session.tabs.close')).toBeLessThan(calls.indexOf('aiVault.deleteSession'))
  })

  it('deletes nothing when the session would not close', async () => {
    const { client, calls } = fakeHost(true)
    expect(await deleteListedSessionHistory(client, target)).toBe('failed')
    expect(calls).not.toContain('aiVault.deleteSession')
  })
})
