import { useMemo } from 'react'
import { useRouter } from 'expo-router'
import { requestHomeTab } from '../../home/home-tab-request'
import type { MobileSessionRouteParams } from '../../session/mobile-session-route'
import { useOpenMobileSession } from '../../session/use-open-mobile-session'
import type { RouterHref } from '../route-href'
import type { RecentJump } from './RecentQuickButtons'

export type RecentNavigation = {
  goHome: (tab: RecentJump) => void
  push: (href: RouterHref) => void
  openSession: (params: MobileSessionRouteParams) => void
}

/** Where Recent's buttons and rows go; the web sibling asks the app for what its page cannot show. */
export function useRecentNavigation(): RecentNavigation {
  const router = useRouter()
  const openSession = useOpenMobileSession()
  return useMemo(
    () => ({
      // Home is the root: every screen above it closes, as a home button does.
      goHome: (tab) => {
        router.dismissTo('/')
        requestHomeTab(tab)
      },
      push: (href) => router.push(href),
      openSession
    }),
    [router, openSession]
  )
}
