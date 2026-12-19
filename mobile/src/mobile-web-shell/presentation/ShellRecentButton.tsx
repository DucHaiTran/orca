import { useEffect, useState } from 'react'
import { Pressable, View, useWindowDimensions } from 'react-native'
import { History } from 'lucide-react-native'
import { RecentScreensButton } from '../../navigation/recent/RecentScreensButton'
import { openRecentScreens } from '../../navigation/recent/recent-screens-open'
import { NAV_BAR_BUTTON_SIZE } from '../../components/nav-bar/NavBarButton'
import { NAV_BAR_HEIGHT } from '../../components/nav-bar/NavBar'
import { feedback, radii, spacing } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import type { BridgeSafeAreaInsets } from '../bridge/page-geometry/bridge-safe-area-insets'
import { tapOpensViewer, type ShellPageTap } from './shell-page-taps'

export { useShellPageTaps } from './shell-page-taps'

// Chat screens: a session's or a bot room's bar has Back then an empty slot, on old pages too.
const CHAT_ROUTE = /^\/h\/[^/]+\/(?:session|group)\/[^/]+\/?$/
// The page's bar: Back sits at xs, then a gap; see NavBar's leading side.
const AFTER_BACK_LEFT = spacing.xs + NAV_BAR_BUTTON_SIZE + spacing.sm
// MobileImageViewer's round buttons: Close, then the image's Share, then this.
const VIEWER_BUTTON = 44
const VIEWER_RIGHT = spacing.lg + 2 * (VIEWER_BUTTON + spacing.sm)

/** Recent drawn by the shell over a chat page, so pages from older desktops have it too.
 *  The page says only whether it holds Back, for its image viewer, a menu, a sheet or its own
 *  history. Recent moves beside the viewer's Share and Close only when a quick tap in the chat
 *  took Back where it was last free; otherwise the bar is still there. */
export function ShellRecentButton({
  pathname,
  insets,
  covered,
  readTap
}: {
  pathname: string
  insets: BridgeSafeAreaInsets
  covered: boolean
  readTap: () => ShellPageTap | null
}) {
  const { height } = useWindowDimensions()
  const [viewer, setViewer] = useState(false)
  useEffect(() => {
    // Decided as Back is taken, from the touch that took it; held until it is let go.
    setViewer(
      covered &&
        tapOpensViewer(readTap(), Date.now(), {
          top: insets.top + NAV_BAR_HEIGHT,
          bottom: height * 0.8
        })
    )
  }, [covered])
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  const t = useMobileTranslation()
  // Mounted while held: nothing says where Back was last free.
  const [freeAt, setFreeAt] = useState<string | null>(covered ? null : pathname)
  if (!covered && freeAt !== pathname) {
    setFreeAt(pathname)
  }
  // Pages that hold shellRecent leave this slot empty; see useShellDrawsRecent.
  if (!CHAT_ROUTE.test(pathname.split(/[?#]/)[0] ?? '')) {
    return null
  }
  if (covered && viewer && freeAt === pathname) {
    return (
      <Pressable
        style={({ pressed }) => [
          styles.viewerButton,
          { top: insets.top + spacing.sm, right: insets.right + VIEWER_RIGHT },
          pressed && { opacity: feedback.pressedOpacity }
        ]}
        onPress={openRecentScreens}
        accessibilityRole="button"
        accessibilityLabel={t('recent.title', 'Recent')}
      >
        <History size={22} color={colors.textPrimary} strokeWidth={2} />
      </Pressable>
    )
  }
  return (
    <View
      style={[
        styles.barSlot,
        {
          top: insets.top + (NAV_BAR_HEIGHT - NAV_BAR_BUTTON_SIZE) / 2,
          left: insets.left + AFTER_BACK_LEFT
        }
      ]}
    >
      <RecentScreensButton />
    </View>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  barSlot: {
    position: 'absolute',
    width: NAV_BAR_BUTTON_SIZE,
    height: NAV_BAR_BUTTON_SIZE,
    alignItems: 'center',
    justifyContent: 'center'
  },
  viewerButton: {
    position: 'absolute',
    width: VIEWER_BUTTON,
    height: VIEWER_BUTTON,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
    backgroundColor: colors.bgRaised
  }
}))
