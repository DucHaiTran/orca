import { useState } from 'react'
import { Copy } from 'lucide-react-native'
import { BottomDrawer } from '../../components/bottom-drawer/BottomDrawer'
import { ListGroup, ListRow, SectionHeader } from '../../components/list/ListGroup'
import { SheetHeader } from '../../components/nav-bar/SheetHeader'
import { useNow } from '../../hooks/use-now'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'
import { formatTimeAgo } from '../../worktree/agent-lineage/agent-row-display'
import { sessionLineSize } from '../../worktree/session-lines/session-line-meta'
import { useMobileMessageTime } from '../native-chat/transcript/messages/use-mobile-message-time'
import type { MobileSessionController } from '../use-mobile-session-controller'
import { botHomeSizeTarget } from '../../bots/bot-size'
import { useBotSizeRows } from '../../session-sizes/SizeCaption'
import { sessionDetailsRead } from './mobile-session-sheet-reads'
import { SessionTokenGroups } from './SessionTokenGroups'
import { useSheetRead } from './use-sheet-read'

/** One session's id, size and last prompt, from the computer that keeps its transcript. */
export function MobileSessionDetailsSheet({ controller }: { controller: MobileSessionController }) {
  const t = useMobileTranslation()
  const colors = useMobileColors()
  const { client, sessionSheet, setSessionSheet, copyMarkdownText, routeBot } = controller
  const request = sessionSheet?.kind === 'details' ? sessionSheet : null
  const botSizes = useBotSizeRows(
    request && routeBot
      ? botHomeSizeTarget(routeBot.hostKey, routeBot.bot, controller.worktreePath)
      : null,
    routeBot?.bot.name ?? ''
  )
  // Kept through the close so the rows don't blank while the sheet slides away.
  const [shown, setShown] = useState(request)
  if (request && request !== shown) {
    setShown(request)
  }
  const read = useSheetRead(request ?? shown, ({ args }) =>
    client ? sessionDetailsRead.request(client, args).then(sessionDetailsRead.interpret) : null
  )
  const time = useMobileMessageTime(request !== null)
  const now = useNow(30_000, request !== null)
  const details = read.status === 'ready' ? read.result : null
  const pending = read.status === 'loading' ? '…' : t('session.details.unknown', 'Unknown')
  const sessionId = details?.sessionId ?? shown?.knownSessionId ?? null
  const when = (at: number | null | undefined) =>
    at ? `${time.dayLabel(at)} · ${formatTimeAgo(at, now, t)}` : pending
  return (
    <BottomDrawer
      visible={request !== null}
      onClose={() => setSessionSheet(null)}
      dragContentToDismiss
    >
      <SheetHeader
        title={t('session.details.title', 'Session details')}
        onClose={() => setSessionSheet(null)}
      />
      <ListGroup>
        <ListRow
          key="id"
          title={t('session.details.id', 'Session ID')}
          subtitle={sessionId ?? pending}
          subtitleMono
          subtitleLines={3}
          accessory={
            sessionId ? <Copy size={18} color={colors.accentBlue} strokeWidth={2} /> : undefined
          }
          {...(sessionId
            ? {
                accessibilityLabel: t('session.details.copyId', 'Copy session ID'),
                onPress: () =>
                  void copyMarkdownText(
                    sessionId,
                    t('session.details.idCopied', 'Session ID copied')
                  )
              }
            : {})}
        />
        <ListRow
          key="size"
          title={t('session.details.size', 'Size')}
          value={sessionLineSize(details?.sizeBytes) || pending}
        />
        <ListRow
          key="prompt"
          title={t('session.details.lastPrompt', 'Last prompt')}
          subtitle={when(details?.lastPromptAt)}
        />
        <ListRow
          key="activity"
          title={t('session.details.lastActivity', 'Last activity')}
          subtitle={when(details?.lastActivityAt)}
        />
        {details?.codeMode ? (
          <ListRow
            key="mode"
            title={t('session.details.mode', 'Mode')}
            value={t('session.details.codeMode', 'Code mode')}
          />
        ) : null}
      </ListGroup>
      {routeBot && botSizes.length > 0 ? (
        <>
          <SectionHeader
            title={t('session.details.botStorage', 'Kept by {{name}}', { name: routeBot.bot.name })}
          />
          <ListGroup>
            {botSizes.map(({ key, label, value }) => (
              <ListRow key={key} title={label} value={value} />
            ))}
          </ListGroup>
        </>
      ) : null}
      <SessionTokenGroups client={client} request={request ?? shown} />
    </BottomDrawer>
  )
}
