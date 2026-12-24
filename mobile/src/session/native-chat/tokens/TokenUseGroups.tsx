import type { ReactNode } from 'react'
import { Text } from 'react-native'
import type {
  AiVaultTokenCounts,
  AiVaultTokenUse
} from '../../../../../src/shared/ai-vault/contracts/ai-vault-turn-tokens'
import { formatContextTokenCount } from '../../../../../src/shared/native-chat/native-chat-context-usage-summary'
import { ListGroup, ListRow, SectionHeader } from '../../../components/list/ListGroup'
import { MobileSwitch } from '../../../components/controls/MobileSwitch'
import type { Translate } from '../../../i18n/mobile-i18n'
import { useMobileTranslation } from '../../../i18n/use-mobile-translation'
import { spacing, type } from '../../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../../theme/themed-styles'
import { useMobileColors } from '../../../theme/use-mobile-color-scheme'
import {
  setNativeChatShowTokens,
  useNativeChatTextSettings
} from '../preferences/native-chat-text-settings'
import { contextReadout, tokenModelWords } from './turn-token-words'

export function countRows(
  counts: AiVaultTokenCounts,
  t: Translate,
  estimated = false
): ReactNode[] {
  const value = (tokens: number) => `${estimated ? '~' : ''}${formatContextTokenCount(tokens)}`
  return [
    <ListRow
      key="input"
      compactText
      title={t('chat.tokens.input', 'New')}
      value={value(counts.input)}
    />,
    <ListRow
      key="cacheWrite"
      compactText
      title={t('chat.tokens.cacheWrite', 'New, saved to cache')}
      value={value(counts.cacheWrite)}
    />,
    <ListRow
      key="cacheRead"
      compactText
      title={t('chat.tokens.cacheRead', 'Read again from cache')}
      value={value(counts.cacheRead)}
    />,
    <ListRow
      key="output"
      compactText
      title={t('chat.tokens.output', 'Out')}
      value={value(counts.output)}
    />
  ]
}

/** One agent's figures: its models, the four counts kept apart, and how many calls they took. */
export function TokenUseGroup({
  title,
  use,
  first,
  children
}: {
  title: string
  use: AiVaultTokenUse
  first?: boolean
  children?: ReactNode
}): React.JSX.Element {
  const t = useMobileTranslation()
  const models = tokenModelWords(use.models)
  return (
    <>
      <SectionHeader title={title} first={first} />
      <ListGroup>
        {models ? (
          <ListRow
            key="models"
            compactText
            title={t('chat.tokens.model', 'Model')}
            subtitle={models}
            subtitleLines={4}
          />
        ) : null}
        {countRows(use.tokens, t)}
        <ListRow
          key="calls"
          compactText
          title={t('chat.tokens.calls', 'Calls to the model')}
          value={String(use.calls)}
        />
        {children}
      </ListGroup>
    </>
  )
}

export function ContextLengthRow({
  tokens,
  windowTokens
}: {
  tokens: number
  windowTokens?: number
}): React.JSX.Element {
  const t = useMobileTranslation()
  const colors = useMobileColors()
  const { words, warning } = contextReadout(tokens, windowTokens)
  return (
    <ListRow
      compactText
      title={t('chat.tokens.context', 'Context length')}
      value={words}
      valueColor={warning ? colors.statusAmberText : undefined}
      subtitle={
        warning === 'nearly-full'
          ? t('chat.tokens.nearlyFullContext', 'Nearly full. Compact it or start a new session.')
          : warning
            ? t(
                'chat.tokens.longContext',
                'Long: every call reads it all again. Compact it or start a new session.'
              )
            : undefined
      }
      subtitleLines={3}
    />
  )
}

export function ShowTokensRow(): React.JSX.Element {
  const t = useMobileTranslation()
  const { showTokens } = useNativeChatTextSettings()
  const title = t('chat.tokens.show', 'Show model and tokens in chat')
  return (
    <ListRow
      title={title}
      wrapTitle
      accessory={
        <MobileSwitch
          testID="chat-show-tokens"
          accessibilityLabel={title}
          value={showTokens}
          onValueChange={(next) => void setNativeChatShowTokens(next)}
        />
      }
    />
  )
}

export function TokenNote({ children }: { children: string }): React.JSX.Element {
  const styles = useThemedStyles(stylesSheet)
  return <Text style={styles.note}>{children}</Text>
}

const stylesSheet = themedStyleSheet((colors) => ({
  note: {
    ...type.footnote,
    color: colors.textMuted,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm
  }
}))
