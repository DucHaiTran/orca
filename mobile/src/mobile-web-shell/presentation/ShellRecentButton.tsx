import { useEffect, useRef, useState } from 'react'
import { Platform, StyleSheet, View, useWindowDimensions } from 'react-native'
import { RecentScreensButton } from '../../navigation/recent/RecentScreensButton'
import { NAV_BAR_BUTTON_SIZE } from '../../components/nav-bar/NavBarButton'
import { BAR_INSET, NAV_BAR_HEIGHT } from '../../components/nav-bar/NavBar'
import { spacing } from '../../theme/mobile-theme'
import type { BridgeSafeAreaInsets } from '../bridge/page-geometry/bridge-safe-area-insets'
import { shellRecentCentre } from './shell-bar-slot'
import type { ShellBar } from './use-shell-bar'
import { tapOpensViewer, type ShellPageTap } from './shell-page-taps'

// Chat screens: a session's or a bot room's bar.
const CHAT_ROUTE = /^\/h\/[^/]+\/(?:session|group)\/[^/]+\/?$/
// The bar's button centres; see NavBar.
const BAR_STEP = NAV_BAR_BUTTON_SIZE + spacing.sm
const LAST_FROM_RIGHT = BAR_INSET + NAV_BAR_BUTTON_SIZE / 2
const BACK_FROM_LEFT = spacing.xs + NAV_BAR_BUTTON_SIZE / 2

/** Recent drawn by the shell over the page, so every screen of an older desktop's page has it too.
 *  The page says only whether it holds Back, for its image viewer, a menu, a sheet or its own
 *  history. Recent hides for the viewer, which a quick tap in the chat opens; under
 *  the rest the bar is still there. */
export function ShellRecentButton({
  pathname,
  insets,
  covered,
  readTap,
  bar,
  onExplainFillIn
}: {
  pathname: string
  insets: BridgeSafeAreaInsets
  covered: boolean
  readTap: () => ShellPageTap | null
  bar: ShellBar
  onExplainFillIn: () => void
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
  // Mounted while held: nothing says where Back was last free.
  const [freeAt, setFreeAt] = useState<string | null>(covered ? null : pathname)
  if (!covered && freeAt !== pathname) {
    setFreeAt(pathname)
  }
  const onChat = CHAT_ROUTE.test(pathname.split(/[?#]/)[0] ?? '')
  const { slot, watch, stop } = bar
  // Ahead of the bar watcher's own word on a viewer, which comes a moment later, and on Android only.
  const onViewer = onChat && covered && viewer && freeAt === pathname && slot.kind === 'unknown'
  const lastX = useRef<{ pathname: string; x: number } | null>(null)
  useEffect(() => {
    if (slot.kind === 'at') {
      lastX.current = { pathname, x: slot.x }
    } else if (slot.kind === 'own') {
      lastX.current = null
    }
  }, [slot, pathname])
  // Asked again per location: the page swaps screens inside one document.
  useEffect(() => {
    watch(
      insets.top + NAV_BAR_HEIGHT / 2,
      insets.left + BACK_FROM_LEFT,
      width - insets.right - LAST_FROM_RIGHT,
      BAR_STEP
    )
  }, [pathname, width, insets.top, insets.left, insets.right, watch])
  // A new watch takes over from the last one in the page itself; stopping between them would show the
  // page's buttons back in their own places for a frame.
  useEffect(() => stop, [stop])
  if (onViewer) {
    return null
  }
  const x = shellRecentCentre(slot, {
    onChat,
    last: lastX.current?.pathname === pathname ? lastX.current.x : null,
    // Android's watcher answers within moments; a guess before it is a place to jump from.
    usual: Platform.OS === 'android' ? null : width - insets.right - LAST_FROM_RIGHT - BAR_STEP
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
      {/* Nothing watches the bar on iOS, so there the app can't tell this from the page's own. */}
      <RecentScreensButton
        onExplainFillIn={Platform.OS === 'android' ? onExplainFillIn : undefined}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  barSlot: {
    position: 'absolute',
    width: NAV_BAR_BUTTON_SIZE,
    height: NAV_BAR_BUTTON_SIZE,
    alignItems: 'center',
    justifyContent: 'center'
  }
})
