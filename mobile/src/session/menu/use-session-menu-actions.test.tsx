import { act, create, type ReactTestRenderer } from 'react-test-renderer'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useSessionMenuActions, type SessionMenuTarget } from './use-session-menu-actions'

const close = vi.hoisted(() => vi.fn(async () => 'closed' as const))
const deleteHistory = vi.hoisted(() => vi.fn(async (): Promise<string> => 'deleted'))
const forget = vi.hoisted(() => vi.fn())
vi.mock('./session-menu-operations', () => ({
  closeListedSession: close,
  deleteListedSessionHistory: deleteHistory
}))
vi.mock('../../navigation/recent/forget-deleted-session', () => ({ forgetDeletedSession: forget }))
vi.mock('lucide-react-native', () => ({ Bot: 'Bot', Terminal: 'Terminal', Trash2: 'T', X: 'X' }))
vi.mock('../../components/sheets/ConfirmModal', () => ({ ConfirmModal: 'ConfirmModal' }))
vi.mock('../../bots/host-bot-store', () => ({
  useHostBotById: (id: string) => (id ? { name: 'Ada' } : null)
}))
vi.mock('../../platform/clipboard/clipboard', () => ({ useClipboardWriter: () => ({}) }))
vi.mock('../../ui/components/Toast', () => ({ showToast: () => {} }))
vi.mock('../../i18n/use-mobile-translation', () => ({
  useMobileTranslation: () => (_key: string, fallback: string, values?: Record<string, unknown>) =>
    fallback.replace(/{{(\w+)}}/g, (_match, name: string) => String(values?.[name]))
}))
const client = {}
vi.mock('../../transport/connection/client-context', () => ({
  useRpcClientContext: () => ({
    getAllClients: () => [{ hostId: 'h1', client }],
    getState: (hostId: string) => (hostId === 'h1' ? 'connected' : 'disconnected')
  })
}))

const target: SessionMenuTarget = {
  hostId: 'h1',
  worktreeId: 'w1',
  paneKey: 'p1',
  title: 'Fix login',
  kind: 'agent',
  botOwnerId: 'b1',
  open: true
}

let actions: ReturnType<typeof useSessionMenuActions>
let renderer: ReactTestRenderer | undefined
function Probe() {
  actions = useSessionMenuActions()
  return actions.element
}
beforeEach(() => {
  close.mockClear()
  deleteHistory.mockClear()
  forget.mockClear()
  act(() => {
    renderer = create(<Probe />)
  })
})
afterEach(() => act(() => renderer?.unmount()))

it('asks a swipe once, naming what stops, and closes only on its one confirm', async () => {
  act(() => actions.askClose(target, { computer: 'Studio', state: 'working' }))
  expect(actions.confirm?.title).toBe('Close session “Fix login”?')
  expect(actions.confirm?.message).toContain('On Studio. It is running right now. Ada owns this')
  expect(actions.confirm?.message).toContain('You lose:')
  act(() => actions.confirm!.onCancel())
  expect(actions.confirm).toBeNull()
  expect(close).not.toHaveBeenCalled()

  act(() => actions.askClose(target, { computer: 'Studio', state: 'waiting' }))
  expect(actions.confirm?.message).toContain('It is waiting for your answer.')
  await act(async () => actions.confirm!.onConfirm())
  expect(actions.confirm).toBeNull()
  expect(close.mock.calls).toEqual([[client, target]])
})

it('keeps the menu’s Close at two questions', async () => {
  const item = actions.itemsFor(target, null).find(({ id }) => id === 'close')
  act(() => item!.onPress())
  act(() => actions.confirm!.onConfirm())
  expect(close).not.toHaveBeenCalled()
  await act(async () => actions.confirm!.onConfirm())
  expect(close).toHaveBeenCalledTimes(1)
})

it('names a bot’s chat a tab that closes without stopping, and a shell a terminal', () => {
  const chat = { ...target, botChat: true }
  const item = actions.itemsFor(chat, null).find(({ id }) => id === 'close')
  expect(item?.label).toBe('Close tab')
  act(() => item!.onPress())
  expect(actions.confirm).toMatchObject({
    title: 'Close tab “Fix login”?',
    message: 'Only its tab closes. The session is a bot’s chat and keeps running.',
    confirmLabel: 'Close tab'
  })
  act(() => actions.confirm!.onCancel())

  const shell = { ...target, kind: 'terminal' as const, botOwnerId: undefined }
  act(() => actions.askClose(shell, { computer: 'Studio' }))
  expect(actions.confirm).toMatchObject({
    title: 'Close terminal “Fix login”?',
    message: 'On Studio.\n\nYou lose: anything running in it right now, plus its output.',
    confirmLabel: 'Close terminal'
  })
})

/** As the sheet's button does: the confirm, then the cancel that closes it. */
const pressConfirm = () =>
  act(async () => {
    const { onConfirm, onCancel } = renderer!.root.findByType('ConfirmModal' as never).props as {
      onConfirm: () => void
      onCancel: () => void
    }
    onConfirm()
    onCancel()
  })
const chatTarget = { ...target, agentType: 'claude', botOwnerId: undefined }

it('asks twice before it closes and deletes, and a cancel at either question does neither', async () => {
  const ask = () =>
    act(() => actions.askCloseAndDelete(chatTarget, { computer: 'Studio', state: 'working' }))
  ask()
  expect(actions.confirm?.title).toBe('Close “Fix login” and delete its history?')
  expect(actions.confirm?.message).toContain('On Studio. It is running right now.')
  act(() => actions.confirm!.onCancel())
  expect(actions.confirm).toBeNull()

  ask()
  await pressConfirm()
  expect(actions.confirm?.title).toBe('Really delete the transcript of Fix login?')
  expect(actions.confirm?.message).toContain('goes to that computer’s Trash')
  expect(actions.confirm?.message).toContain('Your code files are not touched.')
  act(() => actions.confirm!.onCancel())
  expect(actions.confirm).toBeNull()
  expect(deleteHistory).not.toHaveBeenCalled()

  ask()
  await pressConfirm()
  await pressConfirm()
  expect(actions.confirm).toBeNull()
  expect(deleteHistory).toHaveBeenCalledTimes(1)
  expect(forget).toHaveBeenCalledWith(chatTarget)
})

it('keeps a session in Recent when its history was not deleted', async () => {
  deleteHistory.mockResolvedValueOnce('closed-not-deleted')
  act(() => actions.askCloseAndDelete(chatTarget, { computer: 'Studio' }))
  await pressConfirm()
  await pressConfirm()
  expect(deleteHistory).toHaveBeenCalledTimes(1)
  expect(forget).not.toHaveBeenCalled()
})

it('offers no delete for a bot’s own chat', () => {
  const ids = (botChat: boolean) =>
    actions.itemsFor({ ...chatTarget, botChat }, null).map(({ id }) => id)
  expect(ids(false)).toContain('delete')
  expect(ids(true)).not.toContain('delete')
})
