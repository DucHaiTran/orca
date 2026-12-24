import { useEffect, useState } from 'react'
import { Pressable, Text } from 'react-native'
import { useMobileTranslation } from '../i18n/use-mobile-translation'
import { useOfflineHosts } from '../navigation/recent/host-offline-status'
import { useClipboardWriter } from '../platform/clipboard/clipboard'
import { feedback, pressedStyle, spacing, type } from '../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../theme/themed-styles'
import { sessionLineSize, shortSessionId } from '../worktree/session-lines/session-line-meta'
import { MENU_SIZE_MS } from './session-size-reads'
import type { SizeTarget } from './session-size-store'
import { shownSessionId } from './size-targets'
import { useSizeReads, useStoredSize } from './use-session-size'

const COPIED_MS = 1500

/** The id and size line of a menu's head, under the computer's name. A tap copies the full id. */
export function SizeCaption({
  target,
  botId,
  center
}: {
  target: SizeTarget | null
  botId?: string
  center?: boolean
}) {
  const t = useMobileTranslation()
  useSizeReads(target ? [{ target }] : [], MENU_SIZE_MS)
  const { size, reading } = useStoredSize(target)
  const offlineHosts = useOfflineHosts()
  const offline = target !== null && target.hostId in offlineHosts
  const id = botId ?? (target ? shownSessionId(target, size?.sessionId) : undefined)
  const known = sessionLineSize(size?.sizeBytes)
  const text = known || (reading ? '…' : '')
  return (
    <SizeLine
      id={id}
      label={botId ? t('session.size.bot', 'Bot') : t('session.size.id', 'ID')}
      size={
        botId && text
          ? t('session.size.transcripts', '{{size}} of transcripts', { size: text })
          : text
      }
      dimmed={offline}
      center={center}
    />
  )
}

/** The same line from an id and size already at hand. */
export function SizeLine({
  id,
  label,
  size,
  dimmed = false,
  center = false
}: {
  id: string | undefined
  label: string
  size: string
  dimmed?: boolean
  center?: boolean
}) {
  const t = useMobileTranslation()
  const styles = useThemedStyles(stylesSheet)
  const clipboard = useClipboardWriter()
  const [copied, setCopied] = useState<'done' | 'failed' | null>(null)
  useEffect(() => {
    if (copied) {
      const timer = setTimeout(() => setCopied(null), COPIED_MS)
      return () => clearTimeout(timer)
    }
    return undefined
  }, [copied])
  if (!id && !size) {
    return null
  }
  const line = [id ? `${label} ${shortSessionId(id)}` : '', size].filter(Boolean).join(' · ')
  return (
    <Pressable
      disabled={!id}
      hitSlop={{ top: 4, bottom: 8 }}
      accessibilityRole={id ? 'button' : 'text'}
      accessibilityLabel={id ? `${line}, ${t('session.size.copyId', 'Copy full ID')}` : line}
      onPress={() =>
        id &&
        void clipboard.writeText(id).then(
          () => setCopied('done'),
          () => setCopied('failed')
        )
      }
      style={({ pressed }) => [styles.line, pressed && pressedStyle]}
    >
      <Text
        style={[styles.text, center && styles.center, dimmed && styles.dimmed]}
        numberOfLines={1}
      >
        {copied === 'done'
          ? t('session.size.idCopied', 'Full ID copied')
          : copied === 'failed'
            ? t('common.copyFailed', 'Could not copy')
            : line}
      </Text>
    </Pressable>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  line: { paddingTop: spacing.xxs },
  text: { ...type.meta, color: colors.textMuted },
  center: { textAlign: 'center' },
  dimmed: { opacity: feedback.disabledOpacity }
}))
