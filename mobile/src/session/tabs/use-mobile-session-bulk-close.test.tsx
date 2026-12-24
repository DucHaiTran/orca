import { act, create, type ReactTestRenderer } from 'react-test-renderer'
import { afterEach, expect, it, vi } from 'vitest'
import { mountFixture } from '../../test-support/rpc-recording/react-mounting/recorder-fixture-shape'
import type { MobileSessionTab } from './mobile-session-tabs'
import type { MobileSessionCloseActionsModel } from './use-mobile-session-close-actions'
import { useMobileSessionBulkClose } from './use-mobile-session-bulk-close'

vi.mock('lucide-react-native', () => ({ CopyX: 'CopyX', X: 'X' }))
vi.mock('../../components/sheets/ConfirmModal', () => ({ ConfirmModal: 'ConfirmModal' }))
vi.mock('./use-tab-stop-owner-note', () => ({ useTabStopOwnerNote: () => null }))

const chat = (id: string, state: 'working' | 'waiting' | 'done'): MobileSessionTab => ({
  type: 'agent-session',
  id,
  sessionId: id,
  title: id,
  agent: 'claude',
  isActive: false,
  chatStatus: mountFixture({ state, updatedAt: Date.now() })
})
const shell: MobileSessionTab = {
  type: 'terminal',
  id: 'shell',
  title: 'zsh',
  terminal: 'pty-1',
  isActive: false
}
const tabs = [chat('busy', 'working'), chat('asking', 'waiting'), chat('resting', 'done'), shell]

let renderer: ReactTestRenderer | undefined
afterEach(() => act(() => renderer?.unmount()))

function mount() {
  const close = vi.fn(async () => true)
  let model: ReturnType<typeof useMobileSessionBulkClose> | undefined
  function Probe() {
    model = useMobileSessionBulkClose(
      mountFixture<MobileSessionCloseActionsModel>({
        client: null,
        connState: 'connected',
        worktreeId: 'w1',
        sessionTabs: tabs,
        terminals: [],
        sessionTabsRef: { current: tabs },
        activeSessionTabIdRef: { current: 'resting' },
        markdownDocs: new Map(),
        orphanedMarkdownTabIdsRef: { current: new Set<string>() },
        pendingTerminalActivationAttemptRef: { current: null },
        activeSessionTab: null,
        handleCloseSessionTab: close
      })
    )
    return model.tabStopConfirm
  }
  act(() => {
    renderer = create(<Probe />)
  })
  const press = (tab: MobileSessionTab, id: string) =>
    act(() =>
      model!
        .closeWithBulkActions(tab)
        .find((action) => action.id === id)!
        .onPress()
    )
  return {
    close,
    press,
    model: () => model!,
    popup: () => renderer!.root.findByType('ConfirmModal' as never).props
  }
}

it('asks before the title menu stops an agent at work, and closes one at rest at once', () => {
  const { close, press, popup } = mount()
  press(tabs[0], 'close')
  expect(close).not.toHaveBeenCalled()
  expect(popup()).toMatchObject({
    visible: true,
    title: 'Close session “busy”?',
    message: 'busy is still working. Closing stops it.',
    confirmLabel: 'Close session'
  })
  press(tabs[1], 'close')
  expect(popup().message).toBe('asking is waiting for you. Closing stops it.')
  expect(close).not.toHaveBeenCalled()
  press(tabs[2], 'close')
  expect(close.mock.calls).toEqual([[tabs[2]]])
})

it('counts the sessions Close other tabs stops, and closes none before the answer', () => {
  const { close, press, model } = mount()
  press(tabs[2], 'closeOtherTabs')
  expect(model().bulkCloseConfirm).toMatchObject({
    visible: true,
    title: 'Close 3 other tabs?',
    message: '2 sessions are still working or waiting for you. Closing stops them.'
  })
  expect(close).not.toHaveBeenCalled()
})
