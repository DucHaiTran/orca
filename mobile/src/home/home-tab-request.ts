import { useEffect } from 'react'
import { homeTabOfHref } from './home-tab-href'
import type { HomeTabId } from './tabs/home-tabs'

// Home keeps its tab in its own state; a jump from elsewhere (Recent) asks it to switch once it is shown.
let requested: HomeTabId | null = null
const listeners = new Set<(tab: HomeTabId) => void>()

export function requestHomeTab(tab: HomeTabId): void {
  requested = tab
  for (const listener of listeners) {
    listener(tab)
  }
}

/** The route a page asked for, once the Home tab it named is requested. */
export function takeHomeTab(href: string): string {
  const tab = homeTabOfHref(href)
  if (!tab) {
    return href
  }
  requestHomeTab(tab)
  return '/'
}

export function useHomeTabRequest(select: (tab: HomeTabId) => void): void {
  useEffect(() => {
    const take = (tab: HomeTabId) => {
      requested = null
      select(tab)
    }
    if (requested) {
      take(requested)
    }
    listeners.add(take)
    return () => {
      listeners.delete(take)
    }
  }, [select])
}
