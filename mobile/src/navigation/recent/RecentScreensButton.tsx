import { History } from 'lucide-react-native'
import { NavBarButton } from '../../components/nav-bar/NavBarButton'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { openRecentScreens } from './recent-screens-open'

/** The top bar's Recent button; the list itself is RecentScreensHost at the app root. */
export function RecentScreensButton() {
  const t = useMobileTranslation()
  return (
    <NavBarButton
      icon={History}
      // The shell's bar watcher looks for this, so it never draws a second one.
      testID="recent-button"
      accessibilityLabel={t('recent.title', 'Recent')}
      onPress={openRecentScreens}
    />
  )
}
