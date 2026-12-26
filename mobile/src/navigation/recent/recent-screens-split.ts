import { PAGE_STORAGE_MAX_VALUE_CHARS } from '../../mobile-web-shell/page-storage/page-storage-keys'
import type { RecentScreen } from './recent-screen-rows'
import { splitRecentScreens as splitAsHeld } from './recent-screens-split.web'

// Room for what a page adds before the app splits again, and far enough apart that it seldom does:
// a page saving in that same moment still holds the split from before.
const NEWEST_MAX_CHARS = PAGE_STORAGE_MAX_VALUE_CHARS - 2 * 1024
const NEWEST_KEPT_CHARS = PAGE_STORAGE_MAX_VALUE_CHARS - 4 * 1024

/** As the list was split before, moving the newest part's oldest rows on once it nears what a page can be given. */
export function splitRecentScreens(
  rows: readonly RecentScreen[],
  older: readonly RecentScreen[]
): [RecentScreen[], RecentScreen[]] {
  const [newest, rest] = splitAsHeld(rows, older)
  if (JSON.stringify(newest).length <= NEWEST_MAX_CHARS) {
    return [newest, rest]
  }
  let length = 2
  const over = newest.findIndex((row) => {
    length += JSON.stringify(row).length + 1
    return length > NEWEST_KEPT_CHARS
  })
  return [newest.slice(0, over), [...newest.slice(over), ...rest]]
}
