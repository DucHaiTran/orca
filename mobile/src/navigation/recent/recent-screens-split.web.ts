import { recentScreenKey, type RecentScreen } from './recent-screen-rows'

/** Rows stay where the app put them and new ones join the newest: an older app keeps no other list. */
export function splitRecentScreens(
  rows: readonly RecentScreen[],
  older: readonly RecentScreen[]
): [RecentScreen[], RecentScreen[]] {
  const olderAt = new Map(older.map((row) => [recentScreenKey(row), row.at]))
  const isOlder = (row: RecentScreen) => olderAt.get(recentScreenKey(row)) === row.at
  return [rows.filter((row) => !isOlder(row)), rows.filter(isOlder)]
}
