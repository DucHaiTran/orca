import { describe, expect, it } from 'vitest'
import type { AgentStatusIpcPayload } from '../../../../shared/agent-status/contracts/agent-status-ipc-payload'
import { paneAgentIdentity } from '../../../agent-hooks/server/pane-agent-identity'
import { OrcaRuntimeService } from '../../orca-runtime'

const LEAF = '22222222-2222-4222-8222-222222222222'

const row = (
  tabId: string,
  sessionId: string,
  receivedAt: number,
  extra: Partial<AgentStatusIpcPayload> = {}
): AgentStatusIpcPayload => ({
  paneKey: `${tabId}:${LEAF}`,
  worktreeId: 'repo::/w',
  connectionId: null,
  receivedAt,
  stateStartedAt: receivedAt,
  state: 'done',
  prompt: 'same name',
  agentType: 'claude',
  providerSession: { key: 'session_id', id: sessionId },
  ...extra
})

function runtimeWith(
  rows: AgentStatusIpcPayload[],
  verdicts: Record<string, 'live' | 'unverifiable' | 'exited' | null>,
  suspended?: string
) {
  return new OrcaRuntimeService(null, undefined, {
    getAgentProviderSessionSnapshot: () => rows,
    checkHookAgentPresence: async (paneKey) => verdicts[paneKey.split(':')[0]!] ?? null,
    getPaneAgentIdentity: (paneKey) => {
      const held = rows.find((each) => each.paneKey === paneKey)
      const identity = held ? paneAgentIdentity({ paneKey, row: held }) : null
      return identity && paneKey.startsWith(`${suspended}:`)
        ? { ...identity, suspended: true }
        : identity
    }
  })
}

const claude = { agent: 'claude', sessionId: 'a' }

describe('runningAgentSessionPanes', () => {
  it('names every pane whose process runs the session, latest activity first', async () => {
    const runtime = runtimeWith([row('old', 'a', 1), row('new', 'a', 2), row('other', 'b', 3)], {
      old: 'live',
      new: 'live',
      other: 'live'
    })
    expect(await runtime.runningAgentSessionPanes(claude)).toEqual([`new:${LEAF}`, `old:${LEAF}`])
  })

  it('leaves out a leftover shell, a process it cannot see, a stopped job and a sleeping pane', async () => {
    const runtime = runtimeWith(
      [
        row('exited', 'a', 1),
        row('unseen', 'a', 2),
        row('unknown', 'a', 3),
        row('stopped', 'a', 4),
        row('asleep', 'a', 5, { paneSleep: { ptyId: 'p' } })
      ],
      { exited: 'exited', unseen: 'unverifiable', stopped: 'live', asleep: 'live' },
      'stopped'
    )
    expect(await runtime.runningAgentSessionPanes(claude)).toEqual([])
  })
})
