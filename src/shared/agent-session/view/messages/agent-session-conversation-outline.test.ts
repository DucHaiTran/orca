import { describe, expect, it } from 'vitest'
import {
  assistantReplyProse,
  nativeChatTurnReplyPreviews,
  projectAgentSessionConversationOutline
} from './agent-session-conversation-outline'
import type { AgentJournalRenderItem } from '../../journal/agent-session-journal-types'

describe('assistantReplyProse', () => {
  it('leaves out code fenced with tildes, as with backticks', () => {
    const text = ['Run this:', '~~~sh', 'pnpm install', '~~~', 'Then restart.'].join('\n')

    expect(assistantReplyProse([{ type: 'text', text }])).toBe('Run this: Then restart.')
  })

  it('keeps a backtick block open across a tilde line inside it', () => {
    const text = ['Example:', '```md', '~~~', 'hidden code', '```', 'Then restart.'].join('\n')

    expect(assistantReplyProse([{ type: 'text', text }])).toBe('Example: Then restart.')
  })

  it('drops inline visual and webhook directive lines from the preview', () => {
    const text = [
      'Here is the breakdown:',
      '',
      '  ::orca-visual{file="latency.html" title="Latency"}',
      '::orca-webhook{hook="wh_0123456789abcdef"}',
      '',
      'P99 dropped by 40%.'
    ].join('\n')

    expect(assistantReplyProse([{ type: 'text', text }])).toBe(
      'Here is the breakdown: P99 dropped by 40%.'
    )
  })

  it('keeps inline directive mentions and over-indented lines as prose', () => {
    const inline = 'Use ::orca-visual{file="chart.html"} to embed a chart.'
    expect(assistantReplyProse([{ type: 'text', text: inline }])).toBe(inline)

    const indented = '    ::orca-visual{file="chart.html"}'
    expect(assistantReplyProse([{ type: 'text', text: indented }])).toBe(
      '::orca-visual{file="chart.html"}'
    )
  })
})

describe('nativeChatTurnReplyPreviews', () => {
  it('falls back to earlier turn prose when the last assistant messages are directive-only', () => {
    const previews = nativeChatTurnReplyPreviews(
      [
        { role: 'user', blocks: [{ type: 'text', text: 'Show latency' }] },
        { role: 'assistant', blocks: [{ type: 'text', text: 'P99 dropped by 40%.' }] },
        {
          role: 'assistant',
          blocks: [{ type: 'text', text: '::orca-visual{file="latency.html" title="Latency"}' }]
        },
        {
          role: 'assistant',
          blocks: [{ type: 'text', text: '::orca-webhook{hook="wh_0123456789abcdef"}' }]
        }
      ],
      ['turn-1', 'turn-1', 'turn-1', 'turn-1']
    )

    expect(previews.get('turn-1')).toBe('P99 dropped by 40%.')
  })
})

describe('projectAgentSessionConversationOutline', () => {
  const said = (id: string, text: string, senders?: object[], orchestration?: object) =>
    ({
      itemId: id,
      revision: 1,
      sequence: Number(id),
      observedAt: Number(id),
      body: {
        kind: 'message',
        role: 'user',
        blocks: [{ type: 'text', text }],
        ...(senders
          ? { from: { kind: 'agent', senders, orchestration: orchestration ?? null } }
          : {})
      }
    }) as unknown as AgentJournalRenderItem
  const by = (address: string, name: string | null) => ({
    party: { address, terminalHandle: null, orcaSessionId: null },
    name
  })
  const task =
    'You are working inside Orca, a multi-agent IDE. You are a dispatched worker.\n\n=== TASK ===\nFix the header'
  const items = [
    said('1', task, [by('orca_session_id:bot', 'Orca Dev')], {
      message: 'task',
      runId: 'run_1',
      taskId: 'task_1',
      dispatchId: 'ctx_1'
    }),
    said('2', 'Typed by hand'),
    said('3', 'Background task finished', [by('orca:background-task', null)]),
    said('4', 'And the footer', [by('orca_session_id:bot', 'Orca Dev')])
  ]
  const listed = (options?: { agentMessages?: boolean }) =>
    projectAgentSessionConversationOutline(items, [], undefined, undefined, options).map(
      (entry) => [entry.itemId, entry.preview, entry.senders?.map(({ name }) => name)]
    )

  it('lists other agents’ messages in place, named and unframed, but never Orca’s own', () => {
    expect(listed({ agentMessages: true })).toEqual([
      ['1', 'Fix the header', ['Orca Dev']],
      ['2', 'Typed by hand', undefined],
      ['4', 'And the footer', ['Orca Dev']]
    ])
  })

  it('lists only the person’s for a client that did not ask', () => {
    expect(listed()).toEqual([['2', 'Typed by hand', undefined]])
  })
})
