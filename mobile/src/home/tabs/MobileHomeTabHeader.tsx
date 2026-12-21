import type { ReactNode } from 'react'
import { RecentScreensButton } from '../../navigation/recent/RecentScreensButton'
import { Animated, StyleSheet, Text, View } from 'react-native'
import {
  NAV_BAR_HEIGHT,
  slotButtons,
  useNavBarScrollDivider
} from '../../components/nav-bar/NavBar'
import {
  NAV_BAR_BUTTON_SIZE,
  NAV_BAR_ICON_SIZE,
  NavBarButtonOnSheetContext
} from '../../components/nav-bar/NavBarButton'
import { layout, spacing, type } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { MobileHomeTabComputerLine, type HomeTabComputer } from './MobileHomeTabComputer'

export type MobileHomeTabTitleState = ReturnType<typeof useMobileHomeTabTitle>

// Aligns a trailing NavBarButton's icon edge to the page margin, matching NavBar.
const TRAILING_EDGE_OFFSET = -(NAV_BAR_BUTTON_SIZE - NAV_BAR_ICON_SIZE) / 2

/** Scroll-only hairline state shared by a Home tab's header and its scrollable list. */
export function useMobileHomeTabTitle() {
  return useNavBarScrollDivider()
}

/** Single-row Home tab header: left-aligned 22pt title vertically centered with trailing actions. */
export function MobileHomeTabHeader(props: {
  title: string
  tabTitle: MobileHomeTabTitleState
  /** At most two NavBarButtons. */
  trailing?: ReactNode
  computer?: HomeTabComputer | null
}) {
  const styles = useThemedStyles(stylesSheet)
  // Recent is second from the right on every screen; see NavBar.
  const buttons = slotButtons(props.trailing)
  const others = buttons.slice(0, -1)
  const last = buttons.at(-1)
  return (
    <NavBarButtonOnSheetContext value={true}>
      <View style={styles.chrome}>
        <View style={styles.row}>
          <Text style={styles.title} numberOfLines={1} accessibilityRole="header">
            {props.title}
          </Text>
          <View style={styles.trailing}>
            {others}
            <RecentScreensButton />
            <View style={styles.place}>{last}</View>
          </View>
        </View>
        {props.computer ? (
          <View style={styles.subtitleRow}>
            <MobileHomeTabComputerLine computer={props.computer} />
          </View>
        ) : null}
        <Animated.View
          pointerEvents="none"
          style={[styles.divider, { opacity: props.tabTitle.dividerOpacity }]}
        />
      </View>
    </NavBarButtonOnSheetContext>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  chrome: {
    backgroundColor: colors.groupedPage,
    paddingTop: spacing.xs,
    paddingHorizontal: layout.screenInset,
    paddingBottom: spacing.xsm
  },
  row: {
    height: NAV_BAR_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm
  },
  title: {
    ...type.homeTabTitle,
    color: colors.textPrimary,
    flex: 1,
    minWidth: 0
  },
  trailing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexShrink: 0,
    marginRight: TRAILING_EDGE_OFFSET
  },
  place: { minWidth: NAV_BAR_BUTTON_SIZE, alignItems: 'flex-end' },
  subtitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minWidth: 0,
    marginTop: -spacing.xs,
    paddingBottom: spacing.xxs
  },
  divider: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.borderSubtle
  }
}))
