import { Pressable, StyleSheet, Text, View } from 'react-native'
import { ChevronDown, ChevronRight, Monitor } from 'lucide-react-native'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'
import { pressedStyle, spacing } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { HostVersionText } from '../../host-descriptors/HostVersionText'
import { useHostColor } from '../../host-descriptors/host-colors'
import { agentStateLabel, type AgentDotState } from '../../worktree/agent-lineage/agent-row-display'
import { RecentStatusDot } from './RecentStatusDot'
import { useRecentHostName } from './use-recent-host-name'

/** A computer's section: its name opens its page, the rest of the line folds its rows. */
export function RecentComputerHeader({
  hostId,
  folded,
  count,
  busiest,
  onOpen,
  onToggle
}: {
  hostId: string
  folded: boolean
  /** How many rows a fold hides. */
  count: number
  /** What the folded rows most need you to know: one waits on you, else one is running. */
  busiest?: AgentDotState
  onOpen: () => void
  onToggle: () => void
}) {
  const t = useMobileTranslation()
  const styles = useThemedStyles(stylesSheet)
  const name = useRecentHostName(hostId)
  const color = useHostColor(hostId)
  const colors = useMobileColors()
  const Chevron = folded ? ChevronRight : ChevronDown
  const rowsLabel = t('recent.computer.rows', '{{name}}, {{total}} in Recent', {
    name,
    total: count
  })
  const state = folded ? busiest : undefined
  return (
    <View style={styles.header}>
      {/* Under the name rather than around it, so a screen reader can reach both. */}
      <Pressable
        style={({ pressed }) => [styles.fold, pressed && styles.foldPressed]}
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityLabel={state ? `${rowsLabel}, ${agentStateLabel(state, t)}` : rowsLabel}
        accessibilityState={{ expanded: !folded }}
        aria-expanded={!folded}
      />
      <View pointerEvents="none">
        <Monitor size={16} color={color} strokeWidth={2.2} />
      </View>
      <View style={styles.nameLine} pointerEvents="box-none">
        <Pressable
          style={({ pressed }) => [styles.nameButton, pressed && pressedStyle]}
          onPress={onOpen}
          accessibilityRole="button"
          accessibilityLabel={t('recent.computer.open', 'Open {{name}}', { name })}
        >
          <Text style={[styles.name, { color }]} numberOfLines={1}>
            {name}
          </Text>
        </Pressable>
        <View style={styles.version} pointerEvents="none">
          <HostVersionText hostId={hostId} />
        </View>
      </View>
      <View style={styles.trailing} pointerEvents="none">
        {state ? <RecentStatusDot state={state} /> : null}
        {folded ? <Text style={styles.count}>{count}</Text> : null}
        <Chevron size={16} color={colors.textSecondary} />
      </View>
    </View>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 44,
    marginTop: spacing.sm,
    paddingHorizontal: spacing.sm
  },
  fold: { ...StyleSheet.absoluteFill, borderRadius: 8 },
  foldPressed: { backgroundColor: colors.translucentFill },
  // Short of room, the version is cut before the name.
  nameLine: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'baseline' },
  nameButton: {
    flexShrink: 0,
    maxWidth: '80%',
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.md
  },
  name: { fontSize: 15, fontWeight: '700' },
  version: { flexShrink: 1, minWidth: 0 },
  trailing: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  count: { fontSize: 13, color: colors.textMuted }
}))
