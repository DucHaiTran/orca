import type { SourceControlHubScreen } from './use-source-control-hub-navigation'

/** Where Back goes from the hub: up from a pushed page, out of the hub, or (null) wherever the route's Back goes. */
export type SourceControlHubBack = 'hub' | 'leave' | null

/** Git Graph opened from another screen has no Source Control under it to go back to. */
export function sourceControlHubBack(
  page: SourceControlHubScreen | null,
  graphIsEntry: boolean
): SourceControlHubBack {
  if (page === null) {
    return null
  }
  return page === 'graph' && graphIsEntry ? 'leave' : 'hub'
}
