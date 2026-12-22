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
import { fixedKeyPadPageKeyIds } from '../../../key-input/terminal-key-pad-fixed-order'
import { PhoneDockKey } from '../PhoneDockKey'
import type { KeyRowTouch } from '../use-terminal-key-row-touch'
import { KeyPadFace, keyPadKeyName, keyPadKeyShortLabel } from './KeyPadFace'
import { keyPadStylesSheet } from './key-pad-styles'

export const KEY_PAD_HOLD_MS = 450
const LIFTED_SCALE = 0.8

/** A held key: where it came from and the slot of `toPageId` it would drop on (-1 for none). */
export type KeyPadLift = {
  page: TerminalKeyPadPage
  keyId: string
  from: number
  toPageId: string
  over: number
  dx: number
  dy: number
  /** How far the pad has turned since the hold, so the key stays under the finger. */
  shift: number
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
  dropIndex,
  carriedKeyId,
  arranging,
  sendKeyProps,
  onSendKey,
  onHoldKey,
  onEditKey,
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
  /** The slot a key held anywhere would drop on, on this page. */
  dropIndex: number | null
  /** The key held over this page from another one, which this page would paint over. */
  carriedKeyId: string | null
  /** Taps edit instead of typing and every key, fixed ones too, holds to be dragged. */
  arranging: boolean
  sendKeyProps: (key: TerminalKeyPadSendKey, repeat: boolean, touch: KeyRowTouch) => PressableProps
  onSendKey: (key: TerminalKeyPadSendKey) => void
  onHoldKey: (page: TerminalKeyPadPage, keyId: string) => void
  onEditKey: (page: TerminalKeyPadKeysPage, keyId: string) => void
  onEmptySlot: (pageId: string, index: number) => void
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

  const carried = carriedKeyId === null ? null : terminalKeyPadKey(carriedKeyId)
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
        look.lifted &&
          lift && {
            transform: [
              { translateX: lift.dx + lift.shift },
              { translateY: lift.dy },
              // Smaller than a slot, so the slot it would drop on shows around it.
              { scale: lift.dragged ? LIFTED_SCALE : 1 }
            ]
          }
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
        {look.target && carried ? (
          <KeyPadFace padKey={carried} armed customKeys={customById} />
        ) : (
          children
        )}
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
    page: TerminalKeyPadPage,
    index: number
  ) => {
    const userPage = page.kind === 'keys' ? page : null
    const key = terminalKeyPadKey(id)
    if (!key) {
      return null
    }
    const latch = key.kind === 'modifier' ? dockKeys.modifiers[key.id] : 'off'
    const armed = latch !== 'off'
    const alternate = holdId ? terminalKeyPadKey(holdId) : null
    const disabled = keyDisabled(key)
    const name = keyPadKeyName(key, customById, t)
    const arrangeProps: PressableProps = {
      accessibilityLabel: name,
      ...fire(id, () => (userPage ? onEditKey(userPage, id) : undefined)),
      ...hold(id, () => onHoldKey(page, id)),
      accessibilityHint: t('session.terminalKeyPad.arrangeHint', 'Hold and drag to move this key.')
    }
    return cell(
      id,
      <>
        <KeyPadFace padKey={key} label={label} armed={armed} customKeys={customById} />
        {alternate?.kind === 'send' || alternate?.kind === 'action' ? (
          <Text style={styles.holdText}>
            {alternate.kind === 'send' ? alternate.label : keyPadKeyShortLabel(alternate)}
          </Text>
        ) : null}
        {latch === 'locked' ? <View style={styles.lockBar} /> : null}
      </>,
      arranging
        ? arrangeProps
        : {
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
            ...(alternate?.kind === 'action'
              ? {
                  ...hold(id, () => {
                    triggerMediumImpact()
                    runAction(alternate.id)
                  }),
                  accessibilityHint: t('session.terminalKeyPad.holdFor', 'Hold for {{key}}.', {
                    key: keyPadKeyName(alternate, customById, t)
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
        dimmed: disabled && !arranging,
        lifted: lift?.keyId === id,
        target: dropIndex === index && !(lift?.toPageId === page.id && lift.from === index)
      }
    )
  }

  const cells =
    page.kind === 'fixed'
      ? fixedKeyPadPageKeyIds(page).map((id, index) =>
          padKey(
            id,
            FIXED_TERMINAL_KEY_PAD_KEYS.find((fixed) => fixed.id === id) ?? {},
            page,
            index
          )
        )
      : Array.from({ length: KEY_PAD_PAGE_KEYS }, (_, index) => {
          const id = page.keyIds[index] ?? null
          return id === null
            ? cell(
                `empty-${index}`,
                <Plus size={16} color={colors.textMuted} strokeWidth={2} />,
                {
                  ...fire(`empty-${index}`, () => onEmptySlot(page.id, index)),
                  accessibilityLabel: t('session.terminalKeyPad.addKey', 'Add a key')
                },
                { empty: true, target: dropIndex === index }
              )
            : padKey(id, {}, page, index)
        })
  const liftedRow = lift ? Math.floor(lift.from / KEY_PAD_COLUMNS) : null
  return (
    <View
      // A held key is drawn by its own page, which then has to sit over the page it was carried to.
      style={[styles.page, { width }, lift && styles.slotLifted]}
      aria-hidden={hidden}
      importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}
    >
      <View style={[styles.row, liftedRow === 0 && styles.slotLifted]}>
        {cells.slice(0, KEY_PAD_COLUMNS)}
      </View>
      <View style={[styles.row, liftedRow === 1 && styles.slotLifted]}>
        {cells.slice(KEY_PAD_COLUMNS)}
      </View>
    </View>
  )
}
