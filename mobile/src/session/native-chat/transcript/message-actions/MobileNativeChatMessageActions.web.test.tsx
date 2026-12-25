// @vitest-environment happy-dom
import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { AgentSessionRewindSurface } from '../../../../../../src/shared/agent-session/lifecycle/rewind/agent-session-rewind-request'
import type { NativeChatMessage } from '../../../../../../src/shared/native-chat/native-chat-types'

const copied = vi.hoisted((): string[] => [])
vi.mock('react-native', () => vi.importActual('react-native-web'))
vi.mock('lucide-react-native', () => {
  const Icon = () => null
  return { Check: Icon, Copy: Icon, Ellipsis: Icon, GitFork: Icon, Pencil: Icon, X: Icon }
})
vi.mock('../../../../i18n/use-mobile-translation', () => ({
  useMobileTranslation: () => (_key: string, fallback: string) => fallback
}))
vi.mock('../../../../platform/clipboard/clipboard', () => ({
  useClipboardWriter: () => ({ writeText: async (text: string) => void copied.push(text) })
}))
vi.mock('../../../../platform/text-selection/pressed-text-selection', () =>
  vi.importActual('../../../../platform/text-selection/pressed-text-selection.web')
)
vi.mock('../../../../platform/haptics/haptics', () => ({ triggerError: () => {} }))

import {
  MobileNativeChatForkContext,
  type MobileNativeChatFork
} from '../../history/use-mobile-native-chat-fork'
import { MobileNativeChatLongPressContent } from '../message-content/MobileNativeChatLongPressContent'
import { MobileNativeChatMessageActions } from './MobileNativeChatMessageActions'
import { MobileNativeChatRewindContext } from './mobile-native-chat-rewind-context'
import {
  MobileNativeChatRowOverlaysContext,
  type MobileNativeChatRowOverlays
} from './mobile-native-chat-row-overlays'

const question: NativeChatMessage = {
  id: 'question',
  role: 'user',
  blocks: [{ type: 'text', text: 'Why does **the build** fail?' }],
  timestamp: 1,
  source: 'transcript'
}
const reply: NativeChatMessage = { ...question, id: 'reply', role: 'assistant' }

let container: HTMLElement
let root: Root
const openActions = vi.fn<MobileNativeChatRowOverlays['openActions']>()
const openRewind = vi.fn<MobileNativeChatRowOverlays['openRewind']>()

beforeEach(() => {
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
})
afterEach(() => {
  act(() => root.unmount())
  container.remove()
  copied.length = 0
  vi.clearAllMocks()
})

function show(
  children: ReactNode,
  { fork = null, rewind }: { fork?: MobileNativeChatFork | null; rewind?: string[] } = {}
) {
  const surface = rewind
    ? ({
        eligibleItemIds: new Set(rewind),
        disabledReason: null
      } as Partial<AgentSessionRewindSurface>)
    : undefined
  act(() =>
    root.render(
      <MobileNativeChatRowOverlaysContext value={{ openActions, openRewind }}>
        <MobileNativeChatForkContext value={fork}>
          <MobileNativeChatRewindContext value={surface as AgentSessionRewindSurface | undefined}>
            {children}
          </MobileNativeChatRewindContext>
        </MobileNativeChatForkContext>
      </MobileNativeChatRowOverlaysContext>
    )
  )
}

const labels = () =>
  [...container.querySelectorAll('[role="button"]')].map((button) =>
    button.getAttribute('aria-label')
  )
const press = async (label: string) =>
  act(async () => container.querySelector<HTMLElement>(`[aria-label="${label}"]`)?.click())

const forks = (offer: 'available' | 'reserved', fork = vi.fn()): MobileNativeChatFork => ({
  subscribe: () => () => {},
  offerFor: () => offer,
  fork,
  newChatOffer: () => 'hidden',
  startNewChatWithMessage: () => {},
  commandOffered: () => true,
  forkLatest: () => 'none'
})

it('shows Edit and Fork only where they work', () => {
  show(<MobileNativeChatMessageActions message={question} rewindable />, {
    fork: forks('available'),
    rewind: ['question']
  })
  expect(labels()).toEqual(['Copy message', 'Edit', 'Fork from here', 'More actions'])

  show(<MobileNativeChatMessageActions message={question} rewindable />, {
    fork: forks('reserved'),
    rewind: ['another message']
  })
  expect(labels()).toEqual(['Copy message', 'More actions'])

  show(<MobileNativeChatMessageActions message={reply} />, {
    fork: forks('available'),
    rewind: ['reply']
  })
  expect(labels()).toEqual(['Copy message', 'Fork from this response', 'More actions'])
})

it('acts on its own message, and tells the sheet what the row already shows', async () => {
  const fork = vi.fn()
  show(<MobileNativeChatMessageActions message={question} rewindable />, {
    fork: forks('available', fork),
    rewind: ['question']
  })
  await press('Copy message')
  await press('Edit')
  await press('Fork from here')
  await press('More actions')
  expect(copied).toEqual(['Why does **the build** fail?'])
  expect(openRewind.mock.calls).toEqual([['question']])
  expect(fork.mock.calls).toEqual([[question]])
  expect(openActions.mock.calls).toEqual([
    [question, 'press', { besideRow: ['copyMessage', 'editAndResend', 'fork'], rewindable: true }]
  ])
})

it('leaves a hold on text to the browser, which selects the word', () => {
  show(
    <MobileNativeChatLongPressContent style={null}>
      <span>words</span>
    </MobileNativeChatLongPressContent>
  )
  const hold = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
  container.querySelector('span')?.dispatchEvent(hold)
  expect(hold.defaultPrevented).toBe(false)
  expect(container.querySelector('[data-readable-text]')?.textContent).toBe('words')
  expect(openActions).not.toHaveBeenCalled()
})
