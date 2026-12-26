import { useMemo } from 'react'
import { useRouter } from 'expo-router'
import { homeTabHref } from '../../home/home-tab-href'
import type { BridgeRpcClient } from '../../mobile-web-shell/bridge/client-state/bridge-rpc-client-contract'
import { BRIDGE_HOME_TAB_GRANT } from '../../mobile-web-shell/bridge/protocol/bridge-frame-fields'
import { mobileSessionRouteTarget } from '../../session/mobile-session-route'
import { useOpenMobileSession } from '../../session/use-open-mobile-session'
import { usePageBridgeClient } from '../../transport/connection/client-context.web'
import { hostStackRouteHref } from '../host-stack-navigation'
import { stringifyRouteHref, type RouterHref } from '../route-href'
import { createRefusalReporter, handOffRoute, namesOtherHost } from '../route-handoff.web'
import type { RecentJump } from './RecentQuickButtons'
import type { RecentNavigation } from './use-recent-navigation'

type RefusalReporter = ReturnType<typeof createRefusalReporter>

/** Leaves the page for the app's Home, which no page has a route for; an older app opens it on its last tab. */
export function leavePageForHome(
  client: BridgeRpcClient,
  report: RefusalReporter,
  tab?: RecentJump
): void {
  const opensTab = client.getShellSession()?.grants.native.includes(BRIDGE_HOME_TAB_GRANT)
  if (handOffRoute(client, tab && opensTab ? homeTabHref(tab) : '/', report) === 'refused') {
    client.notifyNavigateBack()
  }
}

export function useRecentNavigation(): RecentNavigation {
  const client = usePageBridgeClient()
  const router = useRouter()
  const openHere = useOpenMobileSession()
  return useMemo(() => {
    const report = createRefusalReporter()
    const push = (href: RouterHref) => {
      if (handOffRoute(client, stringifyRouteHref(href), report) === 'local') {
        router.push(href)
      }
    }
    return {
      goHome: (tab) => leavePageForHome(client, report, tab),
      push,
      openSession: (params) => {
        // Not standalone: that would take this page's place, and Back should return to it.
        const elsewhere = hostStackRouteHref(
          mobileSessionRouteTarget({ ...params, standalone: false })
        )
        if (namesOtherHost(client, stringifyRouteHref(elsewhere))) {
          push(elsewhere)
        } else {
          openHere(params)
        }
      }
    }
  }, [client, router, openHere])
}
