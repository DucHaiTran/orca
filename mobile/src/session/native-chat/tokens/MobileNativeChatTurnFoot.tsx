import { READABLE_TEXT_PROPS } from '../../../platform/text-selection/pressed-text-selection'
import { useState } from 'react'
import { Pressable, ScrollView, Text, View } from 'react-native'
import type {
  AiVaultTokenCompaction,
  AiVaultTurnTokens
} from '../../../../../src/shared/ai-vault/contracts/ai-vault-turn-tokens'
import { formatContextTokenCount } from '../../../../../src/shared/native-chat/native-chat-context-usage-summary'
import { BottomDrawer } from '../../../components/bottom-drawer/BottomDrawer'
import { ListGroup, ListRow, SectionHeader } from '../../../components/list/ListGroup'
import { SheetHeader } from '../../../components/nav-bar/SheetHeader'
import type { Translate } from '../../../i18n/mobile-i18n'
import { useMobileTranslation } from '../../../i18n/use-mobile-translation'
import { feedback, layout, spacing } from '../../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../../theme/themed-styles'
import { chatMetaType, turnLineHit } from '../transcript/messages/mobile-native-chat-message-styles'
import { formatMobileNativeChatTurnStatusLabel } from '../transcript/messages/native-chat-turn-status-copy'
import {
  ContextLengthRow,
  countRows,
  ShowTokensRow,
  TokenNote,
  TokenUseGroup
} from './TokenUseGroups'
import {
  contextReadout,
  newTokens,
  tokenModelWords,
  tokenUseWords,
  wokenByWords
} from './turn-token-words'
import type { MobileNativeChatTurnFootFacts } from './turn-foot-facts'

function compactionWords(compaction: AiVaultTokenCompaction, t: Translate): string {
  const before = compaction.tokensBefore && formatContextTokenCount(compaction.tokensBefore)
  const after = compaction.tokensAfter && formatContextTokenCount(compaction.tokensAfter)
  return [
    compaction.trigger === 'auto' ? t('chat.tokens.compactedAuto', 'Automatic') : null,
    before && after ? `${before} → ${after}` : (before ?? after ?? null)
  ]
    .filter(Boolean)
    .join(' · ')
}

/** The last line of a settled turn: how long, which model, and what it spent. Its details open in a sheet. */
export function MobileNativeChatTurnFoot({
  status,
  tokens,
  contextWindow,
  wokenBy,
  fontScale
}: Omit<MobileNativeChatTurnFootFacts, 'gap'> & { fontScale: number }): React.JSX.Element {
  const styles = useThemedStyles(stylesSheet)
  const t = useMobileTranslation()
  const [open, setOpen] = useState(false)
  const worked =
    status && formatMobileNativeChatTurnStatusLabel({ ...status, elapsedSeconds: 0 }, t)
  const context = tokens?.contextTokens ? contextReadout(tokens.contextTokens, contextWindow) : null
  const words = [
    worked,
    tokens && tokenModelWords(tokens.main.models),
    tokens && tokens.main.calls > 0 ? tokenUseWords(tokens.main, t) : null,
    tokens?.subagents
      ? t('chat.tokens.subagentsNew', 'subagents {{new}} new', {
          new: formatContextTokenCount(newTokens(tokens.subagents.tokens))
        })
      : null,
    tokens?.compactions ? t('chat.tokens.compacted', 'compacted') : null,
    wokenBy ? wokenByWords(wokenBy, t) : null
  ].filter(Boolean)
  return (
    <>
      <Pressable
        testID="turn-token-line"
        style={({ pressed }) => [styles.line, pressed && styles.pressed]}
        {...READABLE_TEXT_PROPS}
        disabled={!tokens}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityHint={t('chat.tokens.openDetails', 'Opens token details')}
      >
        <Text style={[styles.words, chatMetaType(fontScale)]}>
          {words.join(' · ') || (context ? '' : ' ')}
          {context && words.length > 0 ? ' · ' : null}
          {context ? (
            <Text style={context.warning && styles.warning}>
              {t('chat.tokens.contextUsed', 'context\u00a0{{tokens}}', { tokens: context.words })}
            </Text>
          ) : null}
        </Text>
      </Pressable>
      {tokens ? (
        <BottomDrawer readableText visible={open} onClose={() => setOpen(false)}>
          <SheetHeader
            title={t('chat.tokens.turnTitle', 'Tokens of this turn')}
            subtitle={wokenBy ? wokenByWords(wokenBy, t) : (worked ?? undefined)}
            onClose={() => setOpen(false)}
          />
          <ScrollView style={styles.sheet}>
            <TurnTokenGroups tokens={tokens} contextWindow={contextWindow} />
            <View style={styles.sheetEnd} />
          </ScrollView>
        </BottomDrawer>
      ) : null}
    </>
  )
}

function TurnTokenGroups({
  tokens,
  contextWindow
}: {
  tokens: AiVaultTurnTokens
  contextWindow: number | undefined
}): React.JSX.Element {
  const t = useMobileTranslation()
  return (
    <>
      <TokenUseGroup first title={t('chat.tokens.thisAgent', 'This agent')} use={tokens.main}>
        {tokens.contextTokens ? (
          <ContextLengthRow
            key="context"
            tokens={tokens.contextTokens}
            windowTokens={contextWindow}
          />
        ) : null}
      </TokenUseGroup>
      {tokens.subagents ? (
        <TokenUseGroup
          title={t('chat.tokens.subagents', 'Subagents: {{count}}, counted apart', {
            count: tokens.subagents.agents
          })}
          use={tokens.subagents}
        />
      ) : null}
      {tokens.compactions?.map((compaction, index) => (
        <View key={index}>
          <SectionHeader title={t('chat.tokens.compaction', 'Context compaction')} />
          <ListGroup>
            <ListRow
              key="lengths"
              compactText
              title={t('chat.tokens.context', 'Context length')}
              value={compactionWords(compaction, t)}
            />
            {compaction.estimated ? countRows(compaction.estimated, t, true) : null}
          </ListGroup>
          <TokenNote>
            {compaction.estimated
              ? t(
                  'chat.tokens.compactionEstimated',
                  'Estimated from the agent’s running total; not in the figures above.'
                )
              : t(
                  'chat.tokens.compactionUnknown',
                  'The agent did not report what the compaction itself spent.'
                )}
          </TokenNote>
        </View>
      ))}
      <SectionHeader title={t('chat.tokens.setting', 'Setting')} />
      <ListGroup>
        <ShowTokensRow />
      </ListGroup>
    </>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  line: { ...turnLineHit, justifyContent: 'center', paddingHorizontal: layout.screenInset },
  pressed: { opacity: feedback.pressedOpacity },
  words: { color: colors.textMuted, fontVariant: ['tabular-nums'] },
  warning: { color: colors.statusAmberText },
  sheet: { maxHeight: 520 },
  sheetEnd: { height: spacing.lg }
}))
