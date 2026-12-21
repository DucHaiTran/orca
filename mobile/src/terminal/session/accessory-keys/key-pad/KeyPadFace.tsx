import { Text, View } from 'react-native'
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Clipboard,
  Delete,
  History,
  Image,
  ListTree,
  Paperclip,
  type LucideIcon
} from 'lucide-react-native'
import { useThemedStyles } from '../../../../theme/themed-styles'
import { useMobileColors } from '../../../../theme/use-mobile-color-scheme'
import type { Translate } from '../../../../i18n/mobile-i18n'
import type {
  TerminalKeyPadActionId,
  TerminalKeyPadKey
} from '../../../key-input/terminal-key-pad-keys'
import { keyPadStylesSheet } from './key-pad-styles'

// Arrows are drawn: the font's ← is smaller than its ↑ ↓ →.
const ICONS: Record<string, LucideIcon> = {
  arrowUp: ArrowUp,
  arrowDown: ArrowDown,
  arrowLeft: ArrowLeft,
  arrowRight: ArrowRight,
  backspace: Delete,
  history: History,
  paste: Clipboard,
  shortcuts: ListTree,
  photo: Image,
  file: Paperclip
}
// The same arrows on combo caps (^←, ⇧↑), so each matches its plain arrow key.
const ARROW_GLYPHS: Record<string, LucideIcon> = {
  '←': ArrowLeft,
  '→': ArrowRight,
  '↑': ArrowUp,
  '↓': ArrowDown
}
const MODIFIER_LABELS = { ctrl: 'Ctrl', alt: 'Alt', shift: 'Shift' } as const

type CustomKeyLabels = ReadonlyMap<string, { label: string }>

/** What is drawn on a key's cap: an icon, its short label, or the user's own name for it. */
export function KeyPadFace({
  padKey,
  label,
  armed = false,
  customKeys
}: {
  padKey: TerminalKeyPadKey
  label?: string
  armed?: boolean
  customKeys: CustomKeyLabels
}) {
  const styles = useThemedStyles(keyPadStylesSheet)
  const colors = useMobileColors()
  const Icon = ICONS[padKey.id]
  if (Icon) {
    return <Icon size={18} color={colors.textPrimary} strokeWidth={2} />
  }
  if (padKey.kind === 'custom') {
    return (
      <Text style={styles.customKeyText} numberOfLines={2}>
        {customKeys.get(padKey.customId)?.label}
      </Text>
    )
  }
  const text = label ?? keyPadKeyShortLabel(padKey)
  const Arrow = text.length > 1 ? ARROW_GLYPHS[text.slice(-1)] : undefined
  if (Arrow) {
    return (
      <View style={styles.keyFaceRow}>
        <Text style={[styles.keyText, armed && styles.keyTextArmed]}>{text.slice(0, -1)}</Text>
        <Arrow size={16} color={colors.textPrimary} strokeWidth={2} />
      </View>
    )
  }
  return (
    <Text
      style={[styles.keyText, text.length > 3 && styles.keyTextLong, armed && styles.keyTextArmed]}
      numberOfLines={1}
    >
      {text}
    </Text>
  )
}

export function keyPadKeyShortLabel(key: TerminalKeyPadKey): string {
  switch (key.kind) {
    case 'send':
      return key.label
    case 'modifier':
      return MODIFIER_LABELS[key.id]
    default:
      return key.id === 'numpad' ? 'NUM' : ''
  }
}

/** A key's full name, for screen readers, sheet titles and page summaries. */
export function keyPadKeyName(
  key: TerminalKeyPadKey,
  customKeys: CustomKeyLabels,
  t: Translate
): string {
  switch (key.kind) {
    case 'send':
      return key.name
    case 'modifier':
      return MODIFIER_LABELS[key.id]
    case 'custom':
      return customKeys.get(key.customId)?.label ?? ''
    case 'action': {
      const names: Record<TerminalKeyPadActionId, string> = {
        history: t('session.terminalToolbar.history', 'History'),
        paste: t('session.accessoryKeys.pasteFromClipboard', 'Paste from clipboard'),
        shortcuts: t('session.terminalToolbar.shortcuts', 'Shortcuts'),
        photo: t('session.terminalMoreKeys.photo', 'Photo'),
        file: t('session.terminalMoreKeys.file', 'File'),
        numpad: t('session.terminalKeyPad.numberPad', 'Number pad')
      }
      return names[key.id]
    }
  }
}
