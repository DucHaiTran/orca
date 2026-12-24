import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { showToast } from '../../ui/components/Toast'
import { pinRecentScreens, unpinRecentScreen } from './recent-pins'
import { removeRecentScreen, restoreRecentScreen, type RecentScreen } from './recent-screens'
import type { RecentItem } from './RecentScreenRow'

/** Pin, Unpin and Remove from recent, each said back at the sheet's bottom where it needs saying. */
export function useRecentRowChanges(closeMenu: () => void) {
  const t = useMobileTranslation()
  const togglePin = (entries: readonly RecentScreen[], isPinned: boolean) => {
    closeMenu()
    void (isPinned ? unpinRecentScreen(entries[0]!) : pinRecentScreens(entries)).then((done) => {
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
  const removeWithUndo = ({ entry, live }: RecentItem) => {
    closeMenu()
    removeRecentScreen(entry)
    showToast({
      message: live
        ? t('recent.removedStillOpen', 'Still listed: its session is open')
        : t('recent.removed', 'Removed from Recent'),
      action: { label: t('recent.undo', 'Undo'), onPress: () => restoreRecentScreen(entry) }
    })
  }
  return { togglePin, removeWithUndo }
}
