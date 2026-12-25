import { Pressable, Text, View } from 'react-native'
import type { LucideIcon } from 'lucide-react-native'
import { HostCaption } from '../../host-descriptors/HostVersionText'
import type { SizeTarget } from '../../session-sizes/session-size-store'
import { BotSizeCaption, SizeCaption } from '../../session-sizes/SizeCaption'
import type { SessionMenuItem } from '../../session/menu/use-session-menu-actions'
import { pressedStyle, spacing, typography } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'

export type RecentRowMenuAction = {
  key: string
  icon: LucideIcon
  label: string
  destructive?: boolean
  onPress: () => void
}

/** What a Recent row's menu button opens under it. */
export function RecentRowMenu({
  hostId,
  sized,
  bot,
  notes,
  facts,
  actions
}: {
  hostId: string
  /** Its session or bot, where the computer stores something for it. */
  sized: SizeTarget | null
  bot?: { id: string; name: string }
  notes: readonly SessionMenuItem[]
  /** Its folder, and its pane's id where nothing else names it. */
  facts: readonly [path: string | undefined, sessionId: string | null]
  actions: readonly RecentRowMenuAction[]
}) {
  const colors = useMobileColors()
  const styles = useThemedStyles(stylesSheet)
  const [path, sessionId] = facts
  return (
    <View style={styles.menu}>
      <View style={styles.computer}>
        <HostCaption hostId={hostId} />
        {bot ? (
          <BotSizeCaption target={sized} botId={bot.id} name={bot.name} />
        ) : (
          <SizeCaption target={sized} />
        )}
      </View>
      {notes.map((note) => (
        <View key={note.id} style={styles.note}>
          <note.icon size={14} color={colors.skillToken} />
          <Text style={styles.noteText}>{note.label}</Text>
        </View>
      ))}
      {path || sessionId ? (
        <View style={styles.info}>
          {path ? (
            <Text style={styles.infoText} numberOfLines={2}>
              {path}
            </Text>
          ) : null}
          {sessionId ? (
            <Text style={styles.infoText} numberOfLines={1}>
              {sessionId}
            </Text>
          ) : null}
        </View>
      ) : null}
      <View style={styles.actions}>
        {actions.map(({ key, icon: ActionIcon, label, destructive, onPress }) => (
          <Pressable
            key={key}
            accessibilityRole="button"
            onPress={onPress}
            style={({ pressed }) => [styles.action, pressed && pressedStyle]}
          >
            <ActionIcon size={16} color={destructive ? colors.statusRed : colors.textPrimary} />
            <Text
              style={[styles.actionText, destructive && { color: colors.statusRed }]}
              numberOfLines={2}
            >
              {label}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  note: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'flex-start',
    borderRadius: 8,
    backgroundColor: colors.skillTokenSurface,
    padding: spacing.sm,
    marginBottom: spacing.xs
  },
  noteText: { fontSize: 13, color: colors.textPrimary, flex: 1 },
  menu: { paddingHorizontal: spacing.sm, paddingBottom: spacing.sm },
  computer: { paddingHorizontal: spacing.sm, paddingBottom: spacing.xs },
  info: {
    borderRadius: 8,
    backgroundColor: colors.bgPanel,
    padding: spacing.sm,
    gap: 4,
    marginBottom: spacing.xs
  },
  infoText: { fontSize: 12, color: colors.textSecondary, fontFamily: typography.monoFamily },
  actions: { flexDirection: 'row', flexWrap: 'wrap' },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: spacing.sm,
    flexBasis: '50%'
  },
  actionText: { fontSize: 14, color: colors.textPrimary, flexShrink: 1 }
}))
