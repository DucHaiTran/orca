import type { RecentScreen } from './recent-screen-rows'

export function recentHostsToRead(entries: readonly RecentScreen[]): {
  hostIds: string[]
  botHostIds: ReadonlySet<string>
} {
  return {
    hostIds: [...new Set(entries.map((entry) => entry.hostId))].sort(),
    botHostIds: new Set(entries.filter(({ kind }) => kind === 'bot').map(({ hostId }) => hostId))
  }
}
