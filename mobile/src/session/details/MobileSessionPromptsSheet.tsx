import { useRef, useState } from 'react'
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  View,
  type ScrollViewInstance
} from 'react-native'
import {
  ArrowDownToLine,
  ArrowUpToLine,
  ChevronDown,
  ChevronUp,
  Copy,
  CornerDownLeft
} from 'lucide-react-native'
import { BottomDrawer } from '../../components/bottom-drawer/BottomDrawer'
import { ListGroup } from '../../components/list/ListGroup'
import { NavBarButton } from '../../components/nav-bar/NavBarButton'
import { SheetHeader } from '../../components/nav-bar/SheetHeader'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { spacing, type } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'
import { projectStructuredItemToNativeChat } from '../../../../src/shared/agent-session/view/structured-agent-session-projection'
import { agentMessageBody } from '../../../../src/shared/agent-session/view/messages/agent-message-display-text'
import { selfNamedSenderName } from '../../../../src/shared/orchestration/mailbox/sender-address-name'
import { nativeChatPromptText } from '../../../../src/shared/native-chat/transcript/messages/native-chat-prompt-text'
import { readMobileNativeChatItem } from '../native-chat/transcript/projection/mobile-native-chat-item-read'
import { useMobileMessageTime } from '../native-chat/transcript/messages/use-mobile-message-time'
import type { MobileSessionController } from '../use-mobile-session-controller'
import { mobileAgentMessageReadableName } from '../native-chat/transcript/agent-messages/mobile-agent-message-readable-name'
import { readSessionPrompts, type MobileSessionPrompt } from './mobile-session-sheet-reads'
import { useSheetRead } from './use-sheet-read'

/** Your prompts: every one sent in this chat, by you or another agent, oldest first; a tap scrolls the chat to it. */
export function MobileSessionPromptsSheet({ controller }: { controller: MobileSessionController }) {
  const styles = useThemedStyles(stylesSheet)
  const t = useMobileTranslation()
  const { client, sessionSheet, setSessionSheet, showToast, copyMarkdownText, jumpToSessionItem } =
    controller
  const request = sessionSheet?.kind === 'prompts' ? sessionSheet : null
  const [shown, setShown] = useState(request)
  if (request && request !== shown) {
    setShown(request)
  }
  const read = useSheetRead(request ?? shown, ({ chatSessionId }) =>
    client ? readSessionPrompts(client, chatSessionId) : null
  )
  const time = useMobileMessageTime(request !== null)
  const scrollRef = useRef<ScrollViewInstance | null>(null)
  // The list opens on the newest prompt, and stays put once the user scrolls or expands a row.
  const settled = useRef<unknown>(null)
  const prompts = read.status === 'ready' ? read.result.entries : []
  const omitted = read.status === 'ready' ? read.result.omittedEntries : 0
  const close = () => setSessionSheet(null)
  const fullText = async (prompt: MobileSessionPrompt): Promise<string> => {
    if (!client || !shown) {
      throw new Error('Not connected')
    }
    const item = await readMobileNativeChatItem(
      { client, sessionId: shown.chatSessionId },
      prompt.itemId
    )
    const message = item ? projectStructuredItemToNativeChat(item) : null
    return (
      (message && (agentMessageBody(message) ?? nativeChatPromptText(message))) || prompt.preview
    )
  }
  const failed = () => showToast(t('session.prompts.readFailed', 'Couldn’t read this prompt'))
  return (
    <BottomDrawer
      visible={request !== null}
      onClose={close}
      dragContentToDismiss={false}
      contentScrollable={false}
    >
      <SheetHeader
        title={t('session.prompts.title', 'Your prompts')}
        {...(read.status === 'ready'
          ? {
              subtitle: t('session.prompts.count', '{{total}} prompts', {
                total: prompts.length + omitted
              })
            }
          : {})}
        onClose={close}
        {...(prompts.length > 0
          ? {
              leadingButton: (
                <NavBarButton
                  icon={ArrowUpToLine}
                  accessibilityLabel={t('session.prompts.oldest', 'Go to oldest')}
                  onPress={() => scrollRef.current?.scrollTo({ y: 0, animated: true })}
                />
              )
            }
          : {})}
      />
      {read.status === 'loading' ? <ActivityIndicator style={styles.state} /> : null}
      {read.status === 'failed' ? (
        <Text style={styles.state}>
          {t('session.prompts.failed', 'Couldn’t load your prompts. Close this and try again.')}
        </Text>
      ) : null}
      {read.status === 'ready' && prompts.length === 0 ? (
        <Text style={styles.state}>{t('session.prompts.none', 'No prompts yet')}</Text>
      ) : null}
      {prompts.length > 0 ? (
        <>
          <ScrollView
            ref={scrollRef}
            style={styles.list}
            nestedScrollEnabled
            onContentSizeChange={() => {
              if (settled.current !== prompts) {
                settled.current = prompts
                scrollRef.current?.scrollToEnd({ animated: false })
              }
            }}
          >
            <ListGroup>
              {prompts.map((prompt, index) => (
                <PromptRow
                  key={prompt.itemId}
                  prompt={prompt}
                  heading={[String(omitted + index + 1), prompt.at ? time.label(prompt.at) : '']
                    .filter(Boolean)
                    .join(' · ')}
                  readFull={() => fullText(prompt)}
                  onFailed={failed}
                  onCopy={(text) =>
                    void copyMarkdownText(text, t('session.prompts.copied', 'Prompt copied'))
                  }
                  onResend={(text) => {
                    close()
                    // Back in the composer to look over and send, never sent behind the user's back.
                    controller.nativeChatController.setChatComposerText(text)
                  }}
                  onPick={() => {
                    close()
                    if (shown) {
                      jumpToSessionItem({ sessionId: shown.chatSessionId, itemId: prompt.itemId })
                    }
                  }}
                />
              ))}
            </ListGroup>
          </ScrollView>
          <View style={styles.newest}>
            <NavBarButton
              icon={ArrowDownToLine}
              accessibilityLabel={t('session.prompts.newest', 'Go to newest')}
              onPress={() => scrollRef.current?.scrollToEnd({ animated: true })}
            />
          </View>
        </>
      ) : null}
    </BottomDrawer>
  )
}

const SENDERS_SHOWN = 2

/** Whose prompt it is when not yours; a sender Orca has no name for is only "Another agent". */
function PromptSenders({ senders }: { senders: NonNullable<MobileSessionPrompt['senders']> }) {
  const styles = useThemedStyles(stylesSheet)
  const t = useMobileTranslation()
  const names = senders.map(
    ({ name, party, agent }) =>
      mobileAgentMessageReadableName(
        name?.trim() || selfNamedSenderName(party.address),
        agent,
        t
      ) ?? t('session.prompts.unnamedSender', 'Another agent')
  )
  const shown =
    names.length > 0 ? [...new Set(names)] : [t('session.prompts.unnamedSender', 'Another agent')]
  const more = shown.length - SENDERS_SHOWN
  return (
    <Text style={styles.sender} numberOfLines={1}>
      {shown.slice(0, SENDERS_SHOWN).join(', ') + (more > 0 ? ` +${more}` : '')}
    </Text>
  )
}

function PromptRow({
  prompt,
  heading,
  readFull,
  onFailed,
  onCopy,
  onResend,
  onPick
}: {
  prompt: MobileSessionPrompt
  heading: string
  readFull: () => Promise<string>
  onFailed: () => void
  onCopy: (text: string) => void
  onResend: (text: string) => void
  onPick: () => void
}) {
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  const t = useMobileTranslation()
  const [full, setFull] = useState<string | null>(null)
  const Chevron = full === null ? ChevronDown : ChevronUp
  return (
    <View style={styles.row}>
      <Pressable
        style={({ pressed }) => [styles.text, pressed && styles.pressed]}
        accessibilityRole="button"
        onPress={onPick}
      >
        <View style={styles.head}>
          <Text style={styles.heading}>{heading}</Text>
          {prompt.senders ? <PromptSenders senders={prompt.senders} /> : null}
        </View>
        <Text style={styles.prompt} {...(full === null ? { numberOfLines: 3 } : {})}>
          {full ??
            (prompt.preview ||
              (prompt.imageCount > 0
                ? t('session.prompts.image', 'Image attachment')
                : t('session.prompts.message', 'Message')))}
        </Text>
        {prompt.reply ? (
          <Text style={styles.reply} numberOfLines={1}>
            {prompt.reply}
          </Text>
        ) : null}
      </Pressable>
      <Pressable
        style={styles.button}
        accessibilityRole="button"
        accessibilityState={{ expanded: full !== null }}
        accessibilityLabel={
          full === null
            ? t('session.prompts.expand', 'Show full prompt')
            : t('session.prompts.collapse', 'Show less')
        }
        onPress={() => {
          if (full !== null) {
            setFull(null)
          } else {
            void readFull().then(setFull, onFailed)
          }
        }}
      >
        <Chevron size={18} color={colors.textSecondary} strokeWidth={2} />
      </Pressable>
      <Pressable
        style={styles.button}
        accessibilityRole="button"
        accessibilityLabel={t('session.prompts.copy', 'Copy prompt')}
        onPress={() => void readFull().then(onCopy, onFailed)}
      >
        <Copy size={17} color={colors.textSecondary} strokeWidth={2} />
      </Pressable>
      <Pressable
        style={styles.button}
        accessibilityRole="button"
        accessibilityLabel={t('session.prompts.resend', 'Put in the composer to send again')}
        onPress={() => void readFull().then(onResend, onFailed)}
      >
        <CornerDownLeft size={17} color={colors.textSecondary} strokeWidth={2} />
      </Pressable>
    </View>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  state: { ...type.body, color: colors.textSecondary, margin: spacing.lg, textAlign: 'center' },
  list: { flexShrink: 1, maxHeight: 480 },
  newest: { alignItems: 'center', paddingTop: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'flex-start', paddingRight: spacing.sm },
  text: { flex: 1, minWidth: 0, gap: 2, paddingVertical: spacing.md, paddingLeft: spacing.lg },
  pressed: { opacity: 0.6 },
  heading: { ...type.footnote, color: colors.textSecondary, fontVariant: ['tabular-nums'] },
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.xs },
  sender: {
    ...type.footnote,
    maxWidth: '100%',
    paddingHorizontal: spacing.xs,
    borderRadius: 6,
    overflow: 'hidden',
    fontWeight: '600',
    color: colors.skillToken,
    backgroundColor: colors.skillTokenSurface
  },
  prompt: { ...type.body, color: colors.textPrimary },
  reply: { ...type.footnote, color: colors.textSecondary },
  button: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' }
}))
