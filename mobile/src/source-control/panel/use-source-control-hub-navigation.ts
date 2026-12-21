import { useCallback, useEffect, useRef, useState } from 'react'
import { useOptionPager } from '../../components/bottom-drawer/BottomDrawer'
import { useBackClaim } from '../../navigation/use-back-claim'
import type { SourceControlHubRouteTab, SourceControlHubTab } from './mobile-source-control-hub-tab'
import { sourceControlHubBack } from './source-control-hub-back'
import type { PrTabScreen } from '../review/pull-request/use-mobile-pr-tab'

// Screens pushed over the hub: Commits, and the PR tab's Checks and Comments.
export type SourceControlHubScreen = 'commits' | 'graph' | PrTabScreen

function hubTabFor(tab: SourceControlHubRouteTab): SourceControlHubTab {
  return tab === 'history' || tab === 'graph' ? 'changes' : tab
}

/** The hub's segment and the screen pushed over it; `history` links open Commits over Changes.
 *  `leave` closes the whole hub: Back from a Git Graph some other screen opened. */
export function useSourceControlHubNavigation(
  initialTab: SourceControlHubRouteTab,
  leave: () => void
) {
  const screens = useOptionPager<SourceControlHubScreen>()
  const [activeTab, setActiveTab] = useState<SourceControlHubTab>(hubTabFor(initialTab))
  const [graphIsEntry, setGraphIsEntry] = useState(initialTab === 'graph')
  const [visitedTabs, setVisitedTabs] = useState<ReadonlySet<SourceControlHubTab>>(
    () => new Set<SourceControlHubTab>([hubTabFor(initialTab)])
  )

  const selectTab = useCallback((tab: SourceControlHubTab) => {
    setActiveTab(tab)
    setVisitedTabs((prev) => (prev.has(tab) ? prev : new Set(prev).add(tab)))
  }, [])

  // Query-only navigation reuses this screen; adopt the new tab. Only a tab change reruns this.
  const screensRef = useRef(screens)
  useEffect(() => {
    screensRef.current = screens
  })
  useEffect(() => {
    selectTab(hubTabFor(initialTab))
    // An explicit tab from outside (e.g. the session dock) must not stay hidden under a pushed page.
    setGraphIsEntry(initialTab === 'graph')
    if (initialTab === 'graph') {
      // No slide: there is no hub to slide over.
      screensRef.current.show('graph')
    } else if (initialTab === 'history') {
      screensRef.current.open('commits')
    } else if (screensRef.current.page !== null) {
      // Slide it away: dropping the page alone would leave the hub shifted under it.
      screensRef.current.close()
    }
  }, [initialTab, selectTab])

  const { open, close } = screens
  // A page the hub itself opens goes back to the hub.
  const openScreen = useCallback(
    (screen: SourceControlHubScreen) => {
      setGraphIsEntry(false)
      open(screen)
    },
    [open]
  )
  const back = sourceControlHubBack(screens.page, graphIsEntry)
  const goBack = () => (back === 'leave' ? leave() : close())
  useBackClaim(
    back === null
      ? null
      : () => {
          goBack()
          return true
        }
  )

  return { screens, openScreen, goBack, activeTab, visitedTabs, selectTab }
}
