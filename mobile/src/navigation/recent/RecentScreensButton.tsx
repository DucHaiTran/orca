import { History } from 'lucide-react-native'
import { NavBarButton } from '../../components/nav-bar/NavBarButton'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'
import { fillInTint } from '../../theme/fill-in-tint'
import { openRecentScreens } from './recent-screens-open'

/** The top bar's Recent button; the list itself is RecentScreensHost at the app root. */
export function RecentScreensButton({
  onExplainFillIn
}: {
  /** Set where the app draws it for a page without one: yellow, and holding it says why. */
  onExplainFillIn?: () => void
}) {
  const t = useMobileTranslation()
  const colors = useMobileColors()
  const tint = onExplainFillIn ? fillInTint(colors) : null
  return (
    <NavBarButton
      icon={History}
      // The shell's bar watcher looks for this, so it never draws a second one.
      testID="recent-button"
      accessibilityLabel={t('recent.title', 'Recent')}
      onPress={openRecentScreens}
      onLongPress={onExplainFillIn}
      iconColor={tint?.color}
      fillColor={tint?.fill}
    />
  )
}
