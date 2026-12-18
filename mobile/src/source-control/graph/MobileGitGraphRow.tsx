import { memo, useEffect, useRef } from 'react'
import { Animated, Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import { FolderGit2 } from 'lucide-react-native'
import Svg, { Circle, Path } from 'react-native-svg'
import type { GitHistoryItemViewModel } from '../../../../src/shared/git/history/git-history-graph'
import {
  buildGitHistoryGraphDrawing,
  type GitHistoryGraphGeometry
} from '../../../../src/shared/git/history/git-history-graph-paths'
import type { GitHistoryItemRef } from '../../../../src/shared/git/history/git-history-types'
import { radii, spacing, typography } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'
import type { MobileColorScheme } from '../../theme/mobile-theme'
import { mobileGitGraphColor, mobileGitRefKind } from './mobile-git-graph-model'

export const MOBILE_GIT_GRAPH_ROW_HEIGHT = 52

export const MOBILE_GIT_GRAPH_GEOMETRY: GitHistoryGraphGeometry = {
  laneWidth: 14,
  rowHeight: MOBILE_GIT_GRAPH_ROW_HEIGHT,
  curveRadius: 6,
  circleRadius: 4.5,
  circleStrokeWidth: 2
}

const MAX_INLINE_REFS = 2

/** A git worktree whose HEAD is this commit. */
export type MobileGitGraphRowWorktree = { name: string; current: boolean }

// Three blinks in about 1.2 s, after the scroll that brought the row into view settles.
const FLASH_DELAY_MS = 250
const FLASH_IN_MS = 110
const FLASH_OUT_MS = 200
const FLASH_PEAK = 0.45

type Props = {
  viewModel: GitHistoryItemViewModel
  selected: boolean
  currentRefId?: string
  /** Lanes past this width are cut; a commit on a hidden lane is drawn hollow on the edge. */
  visibleWidth: number
  /** One width for every row so subjects line up. */
  columnWidth: number
  scheme: MobileColorScheme
  subtitle: string
  onPress: (id: string) => void
  onLongPress: (id: string) => void
  onLongPressRef: (id: string, ref: GitHistoryItemRef) => void
  worktrees?: readonly MobileGitGraphRowWorktree[]
  /** Changes to replay the go-to-HEAD flash on this row. */
  flashToken?: number
}

export const MobileGitGraphRow = memo(function MobileGitGraphRow({
  viewModel,
  selected,
  currentRefId,
  visibleWidth,
  columnWidth,
  scheme,
  subtitle,
  onPress,
  onLongPress,
  onLongPressRef,
  worktrees,
  flashToken
}: Props) {
  const colors = useMobileColors()
  const styles = useThemedStyles(stylesSheet)
  const item = viewModel.historyItem
  const g = MOBILE_GIT_GRAPH_GEOMETRY
  const drawing = buildGitHistoryGraphDrawing(viewModel, g, visibleWidth)
  const width = columnWidth
  const color = (id: Parameters<typeof mobileGitGraphColor>[0]) => mobileGitGraphColor(id, scheme)
  const background = selected ? colors.bgRaised : colors.bgBase
  const nodeColor = color(drawing.circleColor)
  const r = g.circleRadius
  const cx = drawing.showCircle ? drawing.cx : width - r - 1
  const refs = item.references ?? []
  const inline = refs.slice(0, MAX_INLINE_REFS)
  const hidden = refs.length - inline.length
  const shownWorktree = worktrees?.[0]
  const flash = useRef(new Animated.Value(0)).current
  useEffect(() => {
    if (!flashToken) {
      return
    }
    // The page has no native animation driver.
    const useNativeDriver = Platform.OS !== 'web'
    const blink = Animated.sequence([
      Animated.timing(flash, { toValue: FLASH_PEAK, duration: FLASH_IN_MS, useNativeDriver }),
      Animated.timing(flash, { toValue: 0, duration: FLASH_OUT_MS, useNativeDriver })
    ])
    const run = Animated.sequence([Animated.delay(FLASH_DELAY_MS), blink, blink, blink])
    flash.setValue(0)
    run.start()
    return () => {
      run.stop()
      flash.setValue(0)
    }
  }, [flash, flashToken])

  return (
    <Pressable
      onPress={() => onPress(item.id)}
      onLongPress={() => onLongPress(item.id)}
      delayLongPress={350}
      style={[styles.row, selected && styles.selected]}
      accessibilityRole="button"
      accessibilityLabel={item.subject}
    >
      <Svg width={width} height={g.rowHeight} style={styles.graph}>
        {drawing.paths.map((path) => (
          <Path
            key={path.d}
            d={path.d}
            fill="none"
            stroke={color(path.color)}
            strokeWidth={1.6}
            strokeLinecap="round"
          />
        ))}
        {!drawing.showCircle ? (
          <Circle
            cx={cx}
            cy={drawing.cy}
            r={r}
            fill={background}
            stroke={nodeColor}
            strokeWidth={1.5}
            strokeDasharray="2 2"
          />
        ) : drawing.node === 'HEAD' ? (
          <>
            <Circle
              cx={cx}
              cy={drawing.cy}
              r={r + 2.5}
              fill={nodeColor}
              stroke={background}
              strokeWidth={g.circleStrokeWidth}
            />
            <Circle cx={cx} cy={drawing.cy} r={2} fill={background} />
          </>
        ) : drawing.node === 'merge' ? (
          <>
            <Circle cx={cx} cy={drawing.cy} r={r + 1} fill={nodeColor} />
            <Circle cx={cx} cy={drawing.cy} r={r - 1.5} fill={background} />
          </>
        ) : (
          <Circle cx={cx} cy={drawing.cy} r={r} fill={nodeColor} />
        )}
      </Svg>
      <View style={styles.body}>
        <View style={styles.titleLine}>
          {inline.map((ref) => {
            const kind = mobileGitRefKind(ref)
            const current = ref.id === currentRefId
            const tint = ref.color ? color(ref.color) : colors.textSecondary
            return (
              <Pressable
                key={ref.id}
                onPress={() => onPress(item.id)}
                onLongPress={() => onLongPressRef(item.id, ref)}
                delayLongPress={350}
                style={[styles.badge, { borderColor: tint }, current && { backgroundColor: tint }]}
                accessibilityRole="button"
                accessibilityLabel={ref.name}
              >
                <Text
                  numberOfLines={1}
                  style={[
                    styles.badgeText,
                    { color: current ? colors.onAccent : tint },
                    kind === 'tag' && styles.tagText
                  ]}
                >
                  {kind === 'tag' ? `◆ ${ref.name}` : ref.name}
                </Text>
              </Pressable>
            )
          })}
          {hidden > 0 ? (
            <Pressable onPress={() => onLongPress(item.id)} style={styles.more}>
              <Text style={styles.moreText}>+{hidden}</Text>
            </Pressable>
          ) : null}
          {shownWorktree ? (
            <View
              style={[styles.worktree, shownWorktree.current && styles.worktreeCurrent]}
              accessibilityLabel={shownWorktree.name}
            >
              <FolderGit2
                size={10}
                strokeWidth={2.4}
                color={shownWorktree.current ? colors.onAccent : colors.textSecondary}
              />
              <Text
                numberOfLines={1}
                style={[styles.worktreeText, shownWorktree.current && styles.worktreeTextCurrent]}
              >
                {worktrees!.length > 1
                  ? `${shownWorktree.name} +${worktrees!.length - 1}`
                  : shownWorktree.name}
              </Text>
            </View>
          ) : null}
          <Text numberOfLines={1} style={styles.subject}>
            {item.subject}
          </Text>
        </View>
        <Text numberOfLines={1} style={styles.meta}>
          {subtitle}
        </Text>
      </View>
      {flashToken ? (
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, styles.flash, { opacity: flash }]}
        />
      ) : null}
    </Pressable>
  )
})

const stylesSheet = themedStyleSheet((colors) => ({
  row: {
    height: MOBILE_GIT_GRAPH_ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: spacing.xs,
    paddingRight: spacing.md,
    backgroundColor: colors.bgBase
  },
  selected: { backgroundColor: colors.bgRaised },
  graph: { flexShrink: 0 },
  body: { flex: 1, minWidth: 0, paddingLeft: spacing.xs, gap: 2 },
  titleLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minWidth: 0 },
  badge: {
    flexShrink: 1,
    maxWidth: 130,
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: 6,
    paddingVertical: 0
  },
  badgeText: { fontSize: 11, fontWeight: '600' },
  tagText: { fontStyle: 'italic' },
  more: { paddingHorizontal: 2 },
  worktree: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    flexShrink: 1,
    maxWidth: 110,
    paddingHorizontal: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.bgRaised
  },
  worktreeCurrent: { backgroundColor: colors.accentBlue },
  worktreeText: { fontSize: 10.5, fontWeight: '600', color: colors.textSecondary },
  worktreeTextCurrent: { color: colors.onAccent },
  flash: { backgroundColor: colors.accentBlue },
  moreText: { fontSize: 11, color: colors.textMuted },
  subject: {
    flexShrink: 2,
    flexGrow: 1,
    minWidth: 40,
    color: colors.textPrimary,
    fontSize: typography.bodySize - 1
  },
  meta: { color: colors.textMuted, fontSize: typography.metaSize - 1 }
}))
