import { useEffect, useState } from 'react'
import { Pressable, View, useWindowDimensions } from 'react-native'
import { History } from 'lucide-react-native'
import { RecentScreensButton } from '../../navigation/recent/RecentScreensButton'
import { openRecentScreens } from '../../navigation/recent/recent-screens-open'
import { NAV_BAR_BUTTON_SIZE } from '../../components/nav-bar/NavBarButton'
import { BAR_INSET, NAV_BAR_HEIGHT } from '../../components/nav-bar/NavBar'
import { feedback, radii, spacing } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import type { BridgeSafeAreaInsets } from '../bridge/page-geometry/bridge-safe-area-insets'
import { tapOpensViewer, type ShellPageTap } from './shell-page-taps'

export { useShellPageTaps } from './shell-page-taps'

// Chat screens: a session's or a bot room's bar.
const CHAT_ROUTE = /^\/h\/[^/]+\/(?:session|group)\/[^/]+\/?$/
// Second from the right on the page's bar, and the place after Back; see NavBar.
const BAR_RIGHT = BAR_INSET + NAV_BAR_BUTTON_SIZE + spacing.sm
const AFTER_BACK_LEFT = spacing.xs + NAV_BAR_BUTTON_SIZE + spacing.sm
// MobileImageViewer's round buttons from the right: Close, then this; the image's Share moves one on.
const VIEWER_BUTTON = 44
const VIEWER_STEP = VIEWER_BUTTON + spacing.sm
const VIEWER_RIGHT = spacing.lg + VIEWER_STEP

/** Recent drawn by the shell over a chat page, so pages from older desktops have it too.
 *  The page says only whether it holds Back, for its image viewer, a menu, a sheet or its own
 *  history. Recent moves beside the viewer's Close only when a quick tap in the chat
 *  took Back where it was last free; otherwise the bar is still there. */
export function ShellRecentButton({
  pathname,
  insets,
  covered,
  readTap,
  makeBarRoom
}: {
  pathname: string
  insets: BridgeSafeAreaInsets
  covered: boolean
  readTap: () => ShellPageTap | null
  /** Moves the page's button at a point aside, for pages whose bar still has one where Recent goes. */
  makeBarRoom: (x: number, y: number, toX: number) => void
}) {
  const { width, height } = useWindowDimensions()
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
  const onChat = CHAT_ROUTE.test(pathname.split(/[?#]/)[0] ?? '')
  const onViewer = onChat && covered && viewer && freeAt === pathname
  // Pages that hold shellRecent leave the bar's place empty; see useShellDrawsRecent.
  useEffect(() => {
    if (!onChat) {
      return
    }
    if (onViewer) {
      const x = width - insets.right - VIEWER_RIGHT - VIEWER_BUTTON / 2
      makeBarRoom(x, insets.top + spacing.sm + VIEWER_BUTTON / 2, x - VIEWER_STEP)
    } else {
      makeBarRoom(
        width - insets.right - BAR_RIGHT - NAV_BAR_BUTTON_SIZE / 2,
        insets.top + NAV_BAR_HEIGHT / 2,
        insets.left + AFTER_BACK_LEFT + NAV_BAR_BUTTON_SIZE / 2
      )
    }
    return () => makeBarRoom(-1, 0, 0)
  }, [onChat, onViewer, width, insets.top, insets.left, insets.right, makeBarRoom])
  if (!onChat) {
    return null
  }
  if (onViewer) {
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
          right: insets.right + BAR_RIGHT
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
