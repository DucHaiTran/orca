import { describe, expect, it, vi } from 'vitest'
import {
  HOST_SESSION_ROUTE,
  STANDALONE_SESSION_PARAM,
  navigateToHostStackRoute,
  type HostStackNavigationState,
  type HostStackRootNavigation
} from './host-stack-navigation'

const LIST_ON_SCREEN: HostStackNavigationState = {
  key: 'root',
  index: 0,
  routes: [
    {
      key: 'h-1',
      name: 'h',
      state: {
        key: 'host-stack',
        index: 0,
        routes: [{ key: 'list', name: '[hostId]/index', params: { hostId: 'pc' } }]
      }
    }
  ]
}

function harness() {
  const dispatch = vi.fn()
  const navigation: HostStackRootNavigation = {
    addListener: () => () => {},
    dispatch,
    getState: () => LIST_ON_SCREEN
  }
  const router = { push: vi.fn(), replace: vi.fn() }
  return { dispatch, navigation, router }
}

const standaloneSession = {
  name: HOST_SESSION_ROUTE,
  params: { hostId: 'pc', worktreeId: 'wt-1', [STANDALONE_SESSION_PARAM]: '1' }
}

describe('a standalone session opened while its host list is on screen', () => {
  it('pushes over the list instead of replacing it, so Back returns to the list', () => {
    const { dispatch, navigation, router } = harness()
    navigateToHostStackRoute(navigation, router, 'pc', standaloneSession)
    expect(dispatch).toHaveBeenCalledWith({
      type: 'PUSH',
      target: 'host-stack',
      payload: { name: HOST_SESSION_ROUTE, params: { hostId: 'pc', worktreeId: 'wt-1' } }
    })
    expect(router.replace).not.toHaveBeenCalled()
  })

  it('hands the list page a link that is not standalone', () => {
    const { dispatch, navigation, router } = harness()
    navigateToHostStackRoute(navigation, router, 'pc', standaloneSession, true)
    const [action] = dispatch.mock.calls[0]!
    expect(action.type).toBe('SET_PARAMS')
    const href = decodeURIComponent(Object.values(action.payload.params)[0] as string)
    expect(href).toBe('/h/pc/session/wt-1')
  })
})
