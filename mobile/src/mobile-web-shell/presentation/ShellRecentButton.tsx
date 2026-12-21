import { useEffect, useRef, useState } from 'react'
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
import { shellRecentCentre } from './shell-bar-slot'
import type { ShellBar } from './use-shell-bar'
import { tapOpensViewer, type ShellPageTap } from './shell-page-taps'

export { useShellPageTaps } from './shell-page-taps'

// Chat screens: a session's or a bot room's bar.
const CHAT_ROUTE = /^\/h\/[^/]+\/(?:session|group)\/[^/]+\/?$/
// The bar's button centres; see NavBar.
const BAR_STEP = NAV_BAR_BUTTON_SIZE + spacing.sm
const LAST_FROM_RIGHT = BAR_INSET + NAV_BAR_BUTTON_SIZE / 2
const BACK_FROM_LEFT = spacing.xs + NAV_BAR_BUTTON_SIZE / 2
// MobileImageViewer's round buttons from the right: Close, then this; the image's Share moves one on.
const VIEWER_BUTTON = 44
const VIEWER_STEP = VIEWER_BUTTON + spacing.sm
const VIEWER_RIGHT = spacing.lg + VIEWER_STEP

/** Recent drawn by the shell over the page, so every screen of an older desktop's page has it too.
 *  The page says only whether it holds Back, for its image viewer, a menu, a sheet or its own
 *  history. Recent moves beside the viewer's Close only when a quick tap in the chat
 *  took Back where it was last free; otherwise the bar is still there. */
export function ShellRecentButton({
  pathname,
  insets,
  covered,
  readTap,
  bar
}: {
  pathname: string
  insets: BridgeSafeAreaInsets
  covered: boolean
  readTap: () => ShellPageTap | null
  bar: ShellBar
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
  const { slot, watch, makeRoom } = bar
  // A page view that asks for no Recent (see shell-recent-hide) gets none, even beside a viewer's Close.
  const onViewer = onChat && covered && viewer && freeAt === pathname && slot.kind !== 'own'
  const lastX = useRef<{ pathname: string; x: number } | null>(null)
  useEffect(() => {
    if (slot.kind === 'at') {
      lastX.current = { pathname, x: slot.x }
    }
  }, [slot, pathname])
  // Asked again per location: the page swaps screens inside one document.
  useEffect(() => {
    if (onViewer) {
      const x = width - insets.right - VIEWER_RIGHT - VIEWER_BUTTON / 2
      makeRoom(x, insets.top + spacing.sm + VIEWER_BUTTON / 2, x - VIEWER_STEP)
    } else {
      watch(
        insets.top + NAV_BAR_HEIGHT / 2,
        insets.left + BACK_FROM_LEFT,
        width - insets.right - LAST_FROM_RIGHT,
        BAR_STEP
      )
    }
    return () => makeRoom(-1, 0, 0)
  }, [pathname, onViewer, width, insets.top, insets.left, insets.right, watch, makeRoom])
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
  const x = shellRecentCentre(slot, {
    onChat,
    last: lastX.current?.pathname === pathname ? lastX.current.x : null,
    usual: width - insets.right - LAST_FROM_RIGHT - BAR_STEP
  })
  if (x === null) {
    return null
  }
  // Dimmed and asleep with the page's bar, as while a screen is still opening.
  const look = slot.kind === 'at' ? slot : null
  return (
    <View
      style={[
        styles.barSlot,
        {
          top: insets.top + (NAV_BAR_HEIGHT - NAV_BAR_BUTTON_SIZE) / 2,
          left: x - NAV_BAR_BUTTON_SIZE / 2
        },
        look && look.opacity < 1 && { opacity: look.opacity }
      ]}
      pointerEvents={look && !look.tappable ? 'none' : 'auto'}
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
