const HOME_TAB_HREF = /^\/\?homeTab=([a-z]+)$/

// The tabs a page may ask Home to open on; the bar's own list also brings Home's motion code into the page.
const PAGE_HOME_TABS = ['feed', 'agents', 'bots'] as const
export type PageHomeTab = (typeof PAGE_HOME_TABS)[number]

/** Home on one tab, as a page asks the app for it. */
export const homeTabHref = (tab: PageHomeTab): string => `/?homeTab=${tab}`

export function homeTabOfHref(href: string): PageHomeTab | null {
  const named = HOME_TAB_HREF.exec(href)?.[1]
  return PAGE_HOME_TABS.find((tab) => tab === named) ?? null
}
