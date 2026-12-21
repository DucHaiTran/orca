import { useRef, useState, type ReactNode } from 'react'
import { Pressable, Text, View } from 'react-native'
import { CornerDownLeft, Delete } from 'lucide-react-native'
import { BottomDrawer } from '../../../../components/bottom-drawer/BottomDrawer'
import { MobileSwitch } from '../../../../components/controls/MobileSwitch'
import { ListGroup, ListRow } from '../../../../components/list/ListGroup'
import { SheetHeader } from '../../../../components/nav-bar/SheetHeader'
import { triggerSelection } from '../../../../platform/haptics/haptics'
import { useMobileTranslation } from '../../../../i18n/use-mobile-translation'
import { feedback, radii, spacing, typography } from '../../../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../../../theme/themed-styles'
import { useMobileColors } from '../../../../theme/use-mobile-color-scheme'
import type { MobileSessionController } from '../../../../session/use-mobile-session-controller'
import { setTerminalNumPadAutoEnter } from '../../../key-input/terminal-key-pad'

const NUMBERS = Array.from({ length: 21 }, (_, index) => String(index))
// A menu reading keys one at a time can take a number and Enter in one write as a paste.
const ENTER_AFTER_MS = 60

export function sendNumber(
  controller: Pick<MobileSessionController, 'prepareAccessoryPress'>,
  text: string,
  enter: boolean
): void {
  if (text !== '') {
    void controller.prepareAccessoryPress({ bytes: text }).tap()
  }
  if (enter) {
    setTimeout(
      () => void controller.prepareAccessoryPress({ bytes: '\r' }).tap(),
      text === '' ? 0 : ENTER_AFTER_MS
    )
  }
}

/** 0 to 20 for numbered menus: a tap sends the number and Enter, or builds one when auto-Enter is off. */
export function KeyPadNumberSheet({
  visible,
  autoEnter,
  onClose,
  onSend
}: {
  visible: boolean
  autoEnter: boolean
  onClose: () => void
  onSend: (text: string, enter: boolean) => void
}) {
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  const t = useMobileTranslation()
  const [typed, setTyped] = useState('')
  // Sent once the sheet is gone, so the terminal has its focus back.
  const sendAfterClose = useRef<{ text: string; enter: boolean } | null>(null)
  const close = (send: { text: string; enter: boolean } | null) => {
    sendAfterClose.current = send
    onClose()
  }
  const title = t('session.terminalKeyPad.numberPadAutoEnter', 'Press Enter after each number')
  const button = (
    key: string,
    face: ReactNode,
    onPress: () => void,
    label: string,
    primary = false
  ) => (
    <Pressable
      key={key}
      onPress={() => {
        triggerSelection()
        onPress()
      }}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.key, primary && styles.primaryKey, pressed && styles.pressed]}
    >
      {face}
    </Pressable>
  )
  return (
    <BottomDrawer
      visible={visible}
      onClose={() => close(null)}
      onAfterClose={() => {
        const send = sendAfterClose.current
        sendAfterClose.current = null
        setTyped('')
        if (send) {
          onSend(send.text, send.enter)
        }
      }}
    >
      <SheetHeader
        title={t('session.terminalKeyPad.numberPad', 'Number pad')}
        onClose={() => close(null)}
      />
      <ListGroup>
        {[
          <ListRow
            key="autoEnter"
            title={title}
            accessory={
              <MobileSwitch
                accessibilityLabel={title}
                value={autoEnter}
                onValueChange={(next) => {
                  setTyped('')
                  void setTerminalNumPadAutoEnter(next).catch(() => {})
                }}
              />
            }
          />
        ]}
      </ListGroup>
      <View style={styles.grid}>
        {NUMBERS.map((number) => (
          <View key={number} style={styles.cell}>
            {button(
              number,
              <Text style={styles.keyText}>{number}</Text>,
              () =>
                autoEnter
                  ? close({ text: number, enter: true })
                  : setTyped((current) => current + number),
              number
            )}
          </View>
        ))}
      </View>
      {autoEnter ? (
        <Text style={styles.hint}>
          {t('session.terminalKeyPad.numberPadHintAuto', 'Tap a number to send it with Enter.')}
        </Text>
      ) : (
        <View style={styles.composeRow}>
          <View style={styles.typed}>
            {typed === '' ? (
              <Text style={styles.typedHint} numberOfLines={1}>
                {t('session.terminalKeyPad.numberPadHintCompose', 'Tap numbers, then Enter')}
              </Text>
            ) : (
              <Text style={styles.typedText} numberOfLines={1}>
                {typed}
              </Text>
            )}
          </View>
          <View style={styles.composeKey}>
            {button(
              'backspace',
              <Delete size={18} color={colors.textPrimary} strokeWidth={2} />,
              () => setTyped((current) => current.slice(0, -1)),
              t('session.terminalKeyPad.numberPadBackspace', 'Delete last digit')
            )}
          </View>
          <View style={styles.composeKey}>
            {button(
              'enter',
              <CornerDownLeft size={18} color={colors.bgBase} strokeWidth={2.2} />,
              () => close({ text: typed, enter: true }),
              t('session.terminalKeyPad.numberPadEnter', 'Send with Enter'),
              true
            )}
          </View>
        </View>
      )}
    </BottomDrawer>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: spacing.lg - spacing.xs / 2,
    paddingTop: spacing.md
  },
  cell: {
    width: `${100 / 7}%`,
    padding: spacing.xs / 2
  },
  key: {
    height: 44,
    borderRadius: radii.control,
    backgroundColor: colors.sheetGroup,
    alignItems: 'center',
    justifyContent: 'center'
  },
  primaryKey: {
    backgroundColor: colors.textPrimary
  },
  pressed: {
    opacity: feedback.pressedOpacity
  },
  keyText: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '600',
    fontFamily: typography.monoFamily
  },
  hint: {
    color: colors.textSecondary,
    fontSize: 13,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg
  },
  composeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg
  },
  typed: {
    flex: 1,
    height: 44,
    borderRadius: radii.control,
    backgroundColor: colors.sheetGroup,
    justifyContent: 'center',
    paddingHorizontal: spacing.md
  },
  typedText: {
    color: colors.textPrimary,
    fontSize: 16,
    fontFamily: typography.monoFamily
  },
  typedHint: {
    color: colors.textMuted,
    fontSize: 13
  },
  composeKey: {
    width: 60
  }
}))
