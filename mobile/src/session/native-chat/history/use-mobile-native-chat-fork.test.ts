// @vitest-environment happy-dom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import type { AgentJournalRenderItem } from '../../../../../src/shared/agent-session/journal/agent-session-journal-types'
import { projectStructuredAgentSessionMessages } from '../../../../../src/shared/agent-session/view/structured-agent-session-message-projection'
import { AGENT_SESSION_CREATE_FORK_RUNTIME_CAPABILITY } from '../../../../../src/shared/agent-session/lifecycle/operations/agent-session-create-capabilities'

vi.mock('../agent-session/use-mobile-registered-agent', () => ({
  useMobileRegisteredAgent: () => ({ agent: 'claude', capabilities: { fork: 'checkpoint' } })
}))

import { useMobileNativeChatFork, type MobileNativeChatFork } from './use-mobile-native-chat-fork'

const row = (
  itemId: string,
  sequence: number,
  role: 'user' | 'assistant'
): AgentJournalRenderItem => ({
  itemId,
  sequence,
  revision: 1,
  observedAt: sequence,
  body: { kind: 'message', role, state: 'completed', blocks: [{ type: 'text', text: itemId }] }
})

it("forks your own message through its turn's last reply, and offers none without one", async () => {
  const items = [
    row('ask-1', 1, 'user'),
    row('reply-1a', 2, 'assistant'),
    row('reply-1b', 3, 'assistant'),
    row('ask-2', 4, 'user'),
    row('reply-2', 5, 'assistant'),
    row('ask-3', 6, 'user')
  ]
  const messages = projectStructuredAgentSessionMessages(items, [], [])
  const createFork = vi.fn(async () => {})
  let fork: MobileNativeChatFork | undefined
  function Chat() {
    fork = useMobileNativeChatFork({
      client: null,
      hostCapabilities: [AGENT_SESSION_CREATE_FORK_RUNTIME_CAPABILITY],
      hostStatusPending: false,
      agent: 'claude',
      sessionId: 'session',
      messages,
      turnJournal: { items, submissions: [] },
      agentWorking: false,
      sessionForkSupport: 'supported',
      createFork,
      createNewChat: async () => {}
    })
    return null
  }
  const root = createRoot(document.createElement('div'))
  act(() => root.render(createElement(Chat)))
  const message = (id: string) => messages.find((candidate) => candidate.id === id)!

  expect(fork!.offerFor(message('ask-3'))).toBe('hidden')
  expect(fork!.offerFor(message('ask-1'))).toBe('available')
  await act(async () => fork!.fork(message('ask-1')))
  expect(createFork.mock.calls).toEqual([
    ['claude', { sessionId: 'session', throughItemId: 'reply-1b' }]
  ])
  act(() => root.unmount())
})
