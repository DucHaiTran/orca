import { useEffect, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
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

const NOT_READ = '—'

export type BotSizeRow = { key: string; label: string; value: string }

type ShownSize = ReturnType<typeof useStoredSize>

/** What a bot keeps, a row each: the open chat where there is one, its chats, its workers, its files. */
export function useBotSizeRows(
  target: SizeTarget | null,
  name: string,
  chat?: SizeTarget | null,
  chatIsHome = false
): BotSizeRow[] {
  const t = useMobileTranslation()
  const wanted = [target, chat ?? null].flatMap((each) => (each ? [{ target: each }] : []))
  useSizeReads(wanted, MENU_SIZE_MS)
  const { size, reading } = useStoredSize(target)
  const open = useStoredSize(chat ?? null)
  return target ? botSizeRows(t, name, size, reading, chat ? open : null, chatIsHome) : []
}

// Apart from the hook, so React Compiler adds no caching code for each row to a chunk every route loads.
function botSizeRows(
  t: ReturnType<typeof useMobileTranslation>,
  name: string,
  size: ShownSize['size'],
  reading: boolean,
  chat: ShownSize | null,
  chatIsHome: boolean
): BotSizeRow[] {
  const shown = (bytes: number | undefined, isRead: boolean) =>
    sessionLineSize(bytes) || (bytes === 0 ? '0 KB' : isRead ? '…' : NOT_READ)
  const parts = size?.bot
  const workers = parts?.workers
  const counts = { name, total: workers?.count ?? 0, unsized: workers?.unsized ?? 0 }
  return [
    ...(chat
      ? [
          {
            key: 'chat',
            label: chatIsHome
              ? t('session.size.homeChat', 'This chat (Home)')
              : t('session.size.thisChat', 'This chat'),
            value: shown(chat.size?.sizeBytes, chat.reading)
          }
        ]
      : []),
    {
      key: 'chats',
      label: parts?.chats
        ? t('session.size.allChatsCount', 'All {{name}} chats ({{total}})', {
            name,
            total: parts.chats.count
          })
        : t('session.size.allChats', 'All {{name}} chats', { name }),
      value: shown(parts?.chats ? parts.chats.bytes : size?.sizeBytes, reading)
    },
    // An older computer tells only the chats' size.
    ...(parts
      ? [
          {
            key: 'workers',
            label: !workers
              ? t('session.size.workers', '{{name}}’s workers', counts)
              : workers.unsized > 0
                ? t(
                    'session.size.workersUnsized',
                    '{{name}}’s workers ({{total}}, {{unsized}} not sized)',
                    counts
                  )
                : t('session.size.workersCount', '{{name}}’s workers ({{total}})', counts),
            value:
              workers && workers.unsized > 0 && workers.unsized === workers.count
                ? NOT_READ
                : shown(workers?.bytes, reading)
          },
          {
            key: 'files',
            label: t('session.size.files', '{{name}}’s memory and files', counts),
            value: shown(parts.files?.bytes, reading)
          }
        ]
      : [])
  ]
}

/** A bot's id and what it keeps, in a menu's head. */
export function BotSizeCaption({
  target,
  botId,
  name,
  chat,
  chatIsHome
}: {
  target: SizeTarget | null
  botId: string | undefined
  name: string
  chat?: SizeTarget | null
  /** `chat` is the bot's own Home rather than a side chat. */
  chatIsHome?: boolean
}) {
  const t = useMobileTranslation()
  const styles = useThemedStyles(stylesSheet)
  const rows = useBotSizeRows(target, name, chat, chatIsHome)
  const offlineHosts = useOfflineHosts()
  const offline = target !== null && target.hostId in offlineHosts
  return (
    <>
      <SizeLine id={botId} label={t('session.size.bot', 'Bot')} size="" />
      {rows.map(({ key, label, value }) => (
        <View key={key} style={styles.row} accessible accessibilityLabel={`${label}, ${value}`}>
          <Text style={[styles.text, styles.label, offline && styles.dimmed]} numberOfLines={2}>
            {label}
          </Text>
          <Text style={[styles.text, offline && styles.dimmed]}>{value}</Text>
        </View>
      ))}
    </>
  )
}

/** The id and size line of a menu's head, under the computer's name. A tap copies the full id. */
export function SizeCaption({
  target,
  idOnly = false,
  center
}: {
  target: SizeTarget | null
  /** The size stands in a row of its own below. */
  idOnly?: boolean
  center?: boolean
}) {
  const t = useMobileTranslation()
  useSizeReads(target ? [{ target }] : [], MENU_SIZE_MS)
  const { size, reading } = useStoredSize(target)
  const offlineHosts = useOfflineHosts()
  const offline = target !== null && target.hostId in offlineHosts
  const id = target ? shownSessionId(target, size?.sessionId) : undefined
  const known = sessionLineSize(size?.sizeBytes)
  const text = known || (reading ? '…' : '')
  return (
    <SizeLine
      id={id}
      label={t('session.size.id', 'ID')}
      size={idOnly ? '' : text}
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
  row: { flexDirection: 'row', gap: spacing.md, paddingTop: spacing.xxs },
  label: { flex: 1, minWidth: 0 },
  text: { ...type.meta, color: colors.textMuted },
  center: { textAlign: 'center' },
  dimmed: { opacity: feedback.disabledOpacity }
}))
