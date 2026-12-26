import { act, create, type ReactTestRenderer } from 'react-test-renderer'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { homeTabOfHref } from '../../home/home-tab-href'
import { createBridgeRpcClient } from '../../mobile-web-shell/bridge/bridge-rpc-client'
import { createBridgeInitFrame } from '../../mobile-web-shell/bridge/protocol/bridge-init-frame'
import { RpcClientProvider } from '../../transport/connection/client-context.web'
import type { RecentNavigation } from './use-recent-navigation'
import { useRecentNavigation } from './use-recent-navigation.web'

const router = vi.hoisted(() => ({ push: vi.fn(), dismissTo: vi.fn(), replace: vi.fn() }))
const openHere = vi.hoisted(() => vi.fn())
vi.mock('expo-router', () => ({ useRouter: () => router }))
vi.mock('../../session/use-open-mobile-session', () => ({ useOpenMobileSession: () => openHere }))

let tree: ReactTestRenderer | null = null
beforeEach(() => vi.clearAllMocks())
afterEach(() => act(() => tree?.unmount()))

function openPage(granted: string[]) {
  const sent: { name?: string; href?: string }[] = []
  let deliver: ((json: string) => void) | null = null
  const client = createBridgeRpcClient({
    send: (json) => void sent.push(JSON.parse(json)),
    onMessage: (listener) => {
      deliver = listener
      return () => {}
    }
  })
  deliver!(
    JSON.stringify(
      createBridgeInitFrame({
        sessionId: 's',
        buildId: 'b',
        connection: {
          state: 'connected',
          reconnectAttempt: 0,
          lastConnectedAt: 1,
          lastInboundAt: 1,
          generation: 1
        },
        route: { pathname: '/h/host%201', params: {} },
        pageRoutes: [
          '/h/[hostId]',
          '/h/[hostId]/session/[worktreeId]',
          '/h/[hostId]/files/[worktreeId]'
        ],
        granted,
        host: { id: 'host 1', name: 'Mac', endpoint: 'wss://example.test', lastConnected: 1 },
        storage: {}
      })
    )
  )
  let navigation!: RecentNavigation
  function Probe() {
    navigation = useRecentNavigation()
    return null
  }
  act(() => {
    tree = create(
      <RpcClientProvider client={client}>
        <Probe />
      </RpcClientProvider>
    )
  })
  return {
    navigation,
    asked: () => sent.flatMap((frame) => (frame.name === 'navigate' ? [frame.href] : []))
  }
}

it('asks the app for Home, which the page has no route for', () => {
  const page = openPage(['navigate', 'homeTab'])
  page.navigation.goHome('bots')
  expect(homeTabOfHref(page.asked()[0]!)).toBe('bots')
  // An app from before the tab was named: its own Home, never a second one on top.
  const older = openPage(['navigate'])
  older.navigation.goHome('bots')
  expect(older.asked()).toEqual(['/'])
  expect(router.dismissTo).not.toHaveBeenCalled()
})

it('opens only its own computer’s screens in the page', () => {
  const { navigation, asked } = openPage(['navigate'])
  navigation.push('/h/host%201/files/w')
  navigation.openSession({ hostId: 'host 1', worktreeId: 'w', standalone: true })
  expect(router.push).toHaveBeenCalledTimes(1)
  expect(openHere).toHaveBeenCalledTimes(1)
  expect(asked()).toEqual([])
  navigation.push('/h/host-2/files/w')
  navigation.push('/h/host-2')
  navigation.openSession({ hostId: 'host-2', worktreeId: 'w', paneKey: 'p', standalone: true })
  expect(router.push).toHaveBeenCalledTimes(1)
  expect(openHere).toHaveBeenCalledTimes(1)
  expect(asked().slice(0, 2)).toEqual(['/h/host-2/files/w', '/h/host-2'])
  expect(asked()[2]).toMatch(/^\/h\/host-2\/session\/w\?.*paneKey=p/)
  expect(asked()[2]).not.toContain('standalone')
})
