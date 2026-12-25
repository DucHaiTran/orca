import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { showToast } from '../../ui/components/Toast'
import { pinRecentScreens, unpinRecentScreens } from './recent-pins'
import { removeRecentScreen, restoreRecentScreen, type RecentScreen } from './recent-screens'
import { recentItemEntries } from './recent-session-merge'
import type { RecentItem } from './RecentScreenRow'

/** Pin, Unpin and Remove from recent, each said back at the sheet's bottom where it needs saying. */
export function useRecentRowChanges(closeMenu: () => void) {
  const t = useMobileTranslation()
  const togglePin = (entries: readonly RecentScreen[], isPinned: boolean) => {
    closeMenu()
    void (isPinned ? unpinRecentScreens(entries) : pinRecentScreens(entries)).then((done) => {
      if (done !== 'saved') {
        showToast({
          message:
            done === 'full'
              ? t('recent.pinsFull', 'No room for more pins. Unpin one first.')
              : t('recent.pinFailed', 'Could not save the pin')
        })
      }
    })
  }
  const removeWithUndo = (item: RecentItem) => {
    closeMenu()
    const { entry, live, merged = [{ entry, recorded: item.recorded }] } = item
    const removed = merged.filter((row) => row.recorded).map((row) => row.entry)
    removed.forEach(removeRecentScreen)
    showToast({
      message: live
        ? t('recent.removedStillOpen', 'Still listed: its session is open')
        : t('recent.removed', 'Removed from Recent'),
      action: {
        label: t('recent.undo', 'Undo'),
        onPress: () => removed.forEach(restoreRecentScreen)
      }
    })
  }
  /** Takes a closed session's row out for good, pinned or not. */
  const forget = (item: RecentItem) => {
    const entries = recentItemEntries(item)
    entries.forEach(removeRecentScreen)
    void unpinRecentScreens(entries)
  }
  return { togglePin, removeWithUndo, forget }
}
