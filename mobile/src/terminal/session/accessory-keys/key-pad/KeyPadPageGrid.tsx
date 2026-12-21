import { useEffect, type ReactNode } from 'react'
import { Text, View, type GestureResponderEvent, type PressableProps } from 'react-native'
import { Plus } from 'lucide-react-native'
import { triggerMediumImpact } from '../../../../platform/haptics/haptics'
import { useMobileTranslation } from '../../../../i18n/use-mobile-translation'
import { useThemedStyles } from '../../../../theme/themed-styles'
import { useMobileColors } from '../../../../theme/use-mobile-color-scheme'
import type { MobileSessionController } from '../../../../session/use-mobile-session-controller'
import type { TerminalShortcutModifier } from '../../../key-input/terminal-accessory-keys'
import {
  FIXED_TERMINAL_KEY_PAD_KEYS,
  terminalKeyPadKey,
  type FixedTerminalKeyPadKey,
  type TerminalKeyPadActionId,
  type TerminalKeyPadKey,
  type TerminalKeyPadSendKey
} from '../../../key-input/terminal-key-pad-keys'
import {
  KEY_PAD_COLUMNS,
  KEY_PAD_PAGE_KEYS,
  type TerminalKeyPadKeysPage,
  type TerminalKeyPadPage
} from '../../../key-input/terminal-key-pad'
import { PhoneDockKey } from '../PhoneDockKey'
import type { KeyRowTouch } from '../use-terminal-key-row-touch'
import { KeyPadFace, keyPadKeyName } from './KeyPadFace'
import { keyPadStylesSheet } from './key-pad-styles'

export const KEY_PAD_HOLD_MS = 450

/** A key of the user's held by a finger: where it came from and the slot it would drop on. */
export type KeyPadLift = {
  page: TerminalKeyPadKeysPage
  keyId: string
  from: number
  over: number
  dx: number
  dy: number
  dragged: boolean
}

/** One page: two rows of seven. */
export function KeyPadPageGrid({
  controller,
  page,
  width,
  keyHeight,
  hidden,
  touch,
  lift,
  sendKeyProps,
  onSendKey,
  onHoldKey,
  onEmptySlot,
  onHistory,
  onShortcuts,
  onNumberPad
}: {
  controller: MobileSessionController
  page: TerminalKeyPadPage
  width: number
  keyHeight: number
  hidden: boolean
  touch: KeyRowTouch
  lift: KeyPadLift | null
  sendKeyProps: (key: TerminalKeyPadSendKey, repeat: boolean, touch: KeyRowTouch) => PressableProps
  onSendKey: (key: TerminalKeyPadSendKey) => void
  onHoldKey: (page: TerminalKeyPadKeysPage, keyId: string) => void
  onEmptySlot: (pageId: string) => void
  onHistory: () => void
  onShortcuts: () => void
  onNumberPad: () => void
}) {
  const styles = useThemedStyles(keyPadStylesSheet)
  const colors = useMobileColors()
  const t = useMobileTranslation()
  const { canPaste, canSend, customKeys, dockKeys, isAttachmentBusy } = controller
  const customById = new Map(customKeys.map((key) => [key.id, key]))
  const { cancelPresses } = touch
  // A page removed under a finger never gets its key's release, so a held key would repeat on.
  useEffect(() => cancelPresses, [cancelPresses])

  const runAction = (id: TerminalKeyPadActionId) => {
    switch (id) {
      case 'history':
        return onHistory()
      case 'paste':
        return void controller.handlePaste()
      case 'shortcuts':
        return onShortcuts()
      case 'photo':
        return void controller.attachImage('library')
      case 'file':
        return void controller.attachImage('files')
      case 'numpad':
        return onNumberPad()
    }
  }
  const keyDisabled = (key: TerminalKeyPadKey) =>
    !canSend ||
    (key.id === 'paste' && !canPaste) ||
    ((key.id === 'photo' || key.id === 'file') && isAttachmentBusy)
  const fire = (id: string, action: () => void): PressableProps => ({
    onPressIn: () => touch.arm(id),
    onPress: (event: GestureResponderEvent) => touch.fire(id, event, action)
  })
  /** The hold that isn't a repeat: runs once if the finger hasn't moved, and the release sends nothing. */
  const hold = (id: string, action: () => void): PressableProps => ({
    onLongPress: () => {
      if (touch.stillArmed(id)) {
        touch.disarm(id)
        action()
      }
    },
    delayLongPress: KEY_PAD_HOLD_MS
  })
  const pressProps = (key: TerminalKeyPadKey, repeat: boolean): PressableProps => {
    switch (key.kind) {
      case 'send':
        return sendKeyProps(key, repeat, touch)
      case 'modifier':
        return fire(key.id, () => dockKeys.tapModifier(key.id))
      case 'action':
        return fire(key.id, () => runAction(key.id))
      case 'custom':
        return fire(key.id, () => {
          const custom = customById.get(key.customId)
          if (custom) {
            void controller.prepareAccessoryPress({ bytes: custom.bytes }).tap()
          }
        })
    }
  }

  const cell = (
    id: string,
    children: ReactNode,
    props: PressableProps,
    look: {
      armed?: boolean
      dimmed?: boolean
      empty?: boolean
      lifted?: boolean
      target?: boolean
    } = {}
  ) => (
    <View
      key={id}
      style={[
        styles.slot,
        { height: keyHeight },
        look.lifted && lift && styles.slotLifted,
        look.lifted && lift && { transform: [{ translateX: lift.dx }, { translateY: lift.dy }] }
      ]}
    >
      <PhoneDockKey
        {...props}
        style={({ pressed }) => [
          styles.key,
          look.empty && styles.emptyKey,
          look.armed && styles.keyArmed,
          look.lifted && styles.keyLifted,
          look.target && styles.keyDropTarget,
          pressed && !look.lifted && styles.pressed,
          look.dimmed && styles.disabled
        ]}
        accessibilityRole="button"
      >
        {children}
      </PhoneDockKey>
    </View>
  )
  const latchProps = (id: TerminalShortcutModifier): PressableProps => {
    const latch = dockKeys.modifiers[id]
    return {
      'aria-selected': latch !== 'off',
      'aria-valuetext':
        latch === 'locked'
          ? t('session.accessoryKeys.latchLocked', 'Locked')
          : latch === 'once'
            ? t('session.accessoryKeys.latchOnce', 'For the next key')
            : undefined,
      accessibilityHint: t('session.terminalKeyPad.modifierHint', 'Double tap to lock.')
    }
  }
  const padKey = (
    id: string,
    { label, repeat = false, holdId }: Omit<FixedTerminalKeyPadKey, 'id'>,
    userPage: TerminalKeyPadKeysPage | null,
    index: number
  ) => {
    const key = terminalKeyPadKey(id)
    if (!key) {
      return null
    }
    const latch = key.kind === 'modifier' ? dockKeys.modifiers[key.id] : 'off'
    const armed = latch !== 'off'
    const alternate = holdId ? terminalKeyPadKey(holdId) : null
    const disabled = keyDisabled(key)
    const name = keyPadKeyName(key, customById, t)
    return cell(
      id,
      <>
        <KeyPadFace padKey={key} label={label} armed={armed} customKeys={customById} />
        {alternate?.kind === 'send' ? <Text style={styles.holdText}>{alternate.label}</Text> : null}
        {latch === 'locked' ? <View style={styles.lockBar} /> : null}
      </>,
      {
        // Named first: a typing key brings its own label.
        accessibilityLabel: name,
        ...pressProps(key, repeat),
        // An offline key still holds, to be changed or moved.
        disabled: disabled && !userPage,
        ...(disabled && userPage ? { onPress: () => {}, 'aria-disabled': true } : null),
        ...(key.kind === 'modifier' ? latchProps(key.id) : null),
        ...(alternate?.kind === 'send'
          ? {
              ...hold(id, () => {
                triggerMediumImpact()
                onSendKey(alternate)
              }),
              accessibilityHint: t('session.terminalKeyPad.holdFor', 'Hold for {{key}}.', {
                key: alternate.name
              })
            }
          : null),
        ...(userPage
          ? {
              ...hold(id, () => onHoldKey(userPage, id)),
              accessibilityHint: t(
                'session.terminalKeyPad.holdToChange',
                'Hold to change this key, or hold and drag to move it.'
              )
            }
          : null)
      },
      {
        armed,
        dimmed: disabled,
        lifted: lift?.keyId === id,
        target: lift !== null && lift.over === index && lift.from !== index
      }
    )
  }

  const cells =
    page.kind === 'fixed'
      ? FIXED_TERMINAL_KEY_PAD_KEYS.map(({ id, ...key }, index) => padKey(id, key, null, index))
      : Array.from({ length: KEY_PAD_PAGE_KEYS }, (_, index) => {
          const id = page.keyIds[index]
          return id === undefined
            ? cell(
                `empty-${index}`,
                <Plus size={16} color={colors.textMuted} strokeWidth={2} />,
                {
                  ...fire(`empty-${index}`, () => onEmptySlot(page.id)),
                  accessibilityLabel: t('session.terminalKeyPad.addKey', 'Add a key')
                },
                { empty: true }
              )
            : padKey(id, {}, page, index)
        })
  return (
    <View
      style={[styles.page, { width }]}
      aria-hidden={hidden}
      importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}
    >
      <View style={styles.row}>{cells.slice(0, KEY_PAD_COLUMNS)}</View>
      <View style={styles.row}>{cells.slice(KEY_PAD_COLUMNS)}</View>
    </View>
  )
}
