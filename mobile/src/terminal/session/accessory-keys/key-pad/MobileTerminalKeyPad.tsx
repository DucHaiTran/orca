import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import {
  Platform,
  Pressable,
  ScrollView,
  View,
  useWindowDimensions,
  type GestureResponderEvent,
  type HostInstance,
  type PressableProps,
  type ScrollViewInstance
} from 'react-native'
import { ListTree, SlidersHorizontal, type LucideIcon } from 'lucide-react-native'
import { triggerMediumImpact, triggerSelection } from '../../../../platform/haptics/haptics'
import { useKeyboardPersistingTaps } from '../../../../platform/keyboard/keyboard-persisting-taps'
import { attachDragReorderTouchScrollLock } from '../../../../components/reorder/drag-reorder-scroll-lock'
import { useMobileTranslation } from '../../../../i18n/use-mobile-translation'
import { useThemedStyles } from '../../../../theme/themed-styles'
import { useMobileColors } from '../../../../theme/use-mobile-color-scheme'
import type { MobileSessionController } from '../../../../session/use-mobile-session-controller'
import { SIDEBAR_SWIPE_OWNER_ATTRIBUTE } from '../../../document/surface-input/sidebar-swipe-handoff'
import type { TerminalKeyPadSendKey } from '../../../key-input/terminal-key-pad-keys'
import {
  moveKeyOnPage,
  terminalKeyPadPages,
  updateTerminalKeyPadPages,
  visibleTerminalKeyPadPages,
  type TerminalKeyPad,
  type TerminalKeyPadKeysPage
} from '../../../key-input/terminal-key-pad'
import { MobileTerminalHistorySheet } from '../MobileTerminalHistorySheet'
import {
  isActiveTerminalBracketedPaste,
  sendTerminalHistoryText
} from '../send-terminal-history-text'
import { touchPoint, useTerminalKeyRowTouch, type KeyRowTouch } from '../use-terminal-key-row-touch'
import { keyPadDropIndex, keyPadIsShort, keyPadKeyHeight } from './key-pad-geometry'
import { keyPadStylesSheet } from './key-pad-styles'
import { KeyPadPageGrid, type KeyPadLift } from './KeyPadPageGrid'
import { KeyPadKeySheet, type KeyPadSlot } from './KeyPadKeySheet'
import { KeyPadOptionsSheet } from './KeyPadOptionsSheet'
import { KeyPadNumberSheet, sendNumber } from './KeyPadNumberSheet'

// How far a held key moves before letting go of it is a drop and not a request to change it.
const DRAG_SLOP = 8

export type KeyPadControls = {
  trailing: ReactNode
  status: ReactNode
  statusShown: boolean
}

/**
 * The terminal's two rows of keys, as on 9remote: pages to swipe between, a fixed one whose keys
 * never move (hold for the alternate, or to repeat) and the user's own (hold to change or drag).
 */
export function MobileTerminalKeyPad({
  controller,
  pad,
  sendKeyProps,
  onSendKey,
  shortcutsOpen,
  onShortcuts,
  controls
}: {
  controller: MobileSessionController
  pad: TerminalKeyPad
  /** A typing key's press handling, shared with the bar: fires on release, or repeats while held. */
  sendKeyProps: (key: TerminalKeyPadSendKey, repeat: boolean, touch: KeyRowTouch) => PressableProps
  /** One press of a typing key. */
  onSendKey: (key: TerminalKeyPadSendKey) => void
  shortcutsOpen: boolean
  onShortcuts: () => void
  /** The phone's mic, keyboard key and dictation status; a tablet keeps them on its input bar. */
  controls?: KeyPadControls
}) {
  const styles = useThemedStyles(keyPadStylesSheet)
  const colors = useMobileColors()
  const t = useMobileTranslation()
  const { cancelAccessoryRepeat, canSend, customKeys } = controller
  const pages = visibleTerminalKeyPadPages(terminalKeyPadPages(pad, customKeys))
  const short = keyPadIsShort(useWindowDimensions().height) && controls !== undefined
  const keyHeight = keyPadKeyHeight(short)

  const scrollRef = useRef<ScrollViewInstance>(null)
  const regionRef = useRef<HostInstance>(null)
  const [pageWidth, setPageWidth] = useState(0)
  const [pageIndex, setPageIndex] = useState(0)
  const shownIndex = Math.min(pageIndex, pages.length - 1)
  const showPage = (index: number, animated: boolean) =>
    scrollRef.current?.scrollTo({ x: index * pageWidth, animated })
  // A turn, a split or a removed page leaves the old offset between two pages.
  useLayoutEffect(() => {
    scrollRef.current?.scrollTo({ x: shownIndex * pageWidth, animated: false })
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- the user's own swipes move the page without this.
  }, [pageWidth, pages.length])

  const touch = useTerminalKeyRowTouch({
    scrollRef,
    latest: null,
    cancelAccessoryRepeat,
    followsPageTouch: true
  })
  const { rowTouchHandlers } = touch

  // The user's key under a held finger. The ref answers touches that land before the next render.
  const [lift, setLift] = useState<KeyPadLift | null>(null)
  const liftRef = useRef<KeyPadLift | null>(null)
  const fingerRef = useRef<{ x: number; y: number } | null>(null)
  const putLift = useCallback((next: KeyPadLift | null) => {
    liftRef.current = next
    setLift(next)
  }, [])
  useEffect(() => attachDragReorderTouchScrollLock(regionRef, () => liftRef.current !== null), [])
  const [slot, setSlot] = useState<KeyPadSlot | null>(null)
  const [optionsOpen, setOptionsOpen] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [numbersOpen, setNumbersOpen] = useState(false)

  const holdKey = (page: TerminalKeyPadKeysPage, keyId: string) => {
    triggerMediumImpact()
    // Assistive tech asks for a long press with no finger to follow.
    if (!fingerRef.current) {
      setSlot({ pageId: page.id, keyId })
      return
    }
    const from = page.keyIds.indexOf(keyId)
    putLift({ page, keyId, from, over: from, dx: 0, dy: 0, dragged: false })
  }
  const dragTo = (x: number, y: number) => {
    const held = liftRef.current
    const start = fingerRef.current
    if (!held || !start) {
      return
    }
    const dx = x - start.x
    const dy = y - start.y
    const over = keyPadDropIndex({
      from: held.from,
      dx,
      dy,
      pageWidth,
      keyHeight,
      keyCount: held.page.keyIds.length
    })
    if (over !== held.over) {
      triggerSelection()
    }
    putLift({ ...held, dx, dy, over, dragged: held.dragged || Math.hypot(dx, dy) > DRAG_SLOP })
  }
  const drop = () => {
    const held = liftRef.current
    if (!held) {
      return
    }
    putLift(null)
    if (!held.dragged) {
      setSlot({ pageId: held.page.id, keyId: held.keyId })
    } else if (held.over !== held.from) {
      void updateTerminalKeyPadPages(moveKeyOnPage(held.page.id, held.keyId, held.over)).catch(
        () => {}
      )
    }
  }

  const keepsKeyboard = useKeyboardPersistingTaps('always')
  const setRegion = useCallback(
    (node: HostInstance | null) => {
      keepsKeyboard(node)
      regionRef.current = node
      // The page's own content swipe opens the tabs sidebar; here a swipe turns the page.
      if (typeof HTMLElement !== 'undefined' && node instanceof HTMLElement) {
        node.setAttribute(SIDEBAR_SWIPE_OWNER_ATTRIBUTE, '')
      }
    },
    [keepsKeyboard]
  )

  const stripButton = (Icon: LucideIcon, label: string, onPress: () => void, open?: boolean) => (
    <Pressable
      style={({ pressed }) => [
        styles.stripButton,
        open && styles.stripButtonOpen,
        pressed && styles.pressed
      ]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-expanded={open}
    >
      <Icon size={18} color={colors.textSecondary} strokeWidth={2} />
    </Pressable>
  )
  const padButtons = (
    <>
      {stripButton(SlidersHorizontal, t('session.terminalKeyPad.options', 'Key pad options'), () =>
        setOptionsOpen(true)
      )}
      {stripButton(
        ListTree,
        t('session.terminalToolbar.shortcuts', 'Shortcuts'),
        onShortcuts,
        shortcutsOpen
      )}
    </>
  )
  const dots = (
    <View style={[styles.dots, short && styles.shortDots]}>
      {pages.length > 1
        ? pages.map((page, index) => (
            <Pressable
              key={page.id}
              style={[styles.dotHit, short && styles.shortDotHit]}
              onPress={() => showPage(index, true)}
              accessibilityRole="button"
              accessibilityLabel={t(
                'session.terminalKeyPad.pageOf',
                'Key page {{number}} of {{count}}',
                { number: index + 1, count: pages.length }
              )}
              aria-selected={index === shownIndex}
            >
              <View style={[styles.dot, index === shownIndex && styles.dotCurrent]} />
            </Pressable>
          ))
        : null}
    </View>
  )
  const statusShown = controls?.statusShown ?? false
  const status = statusShown ? (
    <View style={styles.status} pointerEvents="box-none">
      {controls?.status}
    </View>
  ) : null

  return (
    <View ref={setRegion} style={[styles.pad, short && styles.shortPad]}>
      <View style={short && styles.pages}>
        <View
          {...rowTouchHandlers}
          onTouchStart={(event: GestureResponderEvent) => {
            const { pageX, pageY } = touchPoint(event, true)
            fingerRef.current = { x: pageX, y: pageY }
            rowTouchHandlers.onTouchStart(event)
          }}
          onTouchMove={(event: GestureResponderEvent) => {
            if (liftRef.current) {
              const { pageX, pageY } = touchPoint(event, true)
              dragTo(pageX, pageY)
            } else {
              rowTouchHandlers.onTouchMove(event)
            }
          }}
          onTouchEnd={(event: GestureResponderEvent) => {
            if (liftRef.current) {
              // Else the page's click after this release lands on the opening sheet's backdrop.
              event.preventDefault()
            }
            drop()
            fingerRef.current = null
            rowTouchHandlers.onTouchEnd()
          }}
          onTouchCancel={() => {
            putLift(null)
            fingerRef.current = null
            rowTouchHandlers.onTouchCancel()
          }}
        >
          <ScrollView
            ref={scrollRef}
            horizontal
            pagingEnabled
            // The page build holds the scroll by its touch lock; clipping it mid-gesture would drop the touch.
            scrollEnabled={Platform.OS === 'web' || lift === null}
            showsHorizontalScrollIndicator={false}
            // Why: default tap handling makes the first key tap dismiss the keyboard and get swallowed (#5106).
            keyboardShouldPersistTaps="always"
            style={short && statusShown && styles.hidden}
            pointerEvents={short && statusShown ? 'none' : 'auto'}
            onLayout={(event) => setPageWidth(event.nativeEvent.layout.width)}
            onScroll={(event) => {
              touch.onScroll(event)
              if (pageWidth > 0) {
                const index = Math.round(event.nativeEvent.contentOffset.x / pageWidth)
                setPageIndex(Math.min(Math.max(index, 0), pages.length - 1))
              }
            }}
            scrollEventThrottle={16}
          >
            {pages.map((page, index) => (
              <KeyPadPageGrid
                key={page.id}
                controller={controller}
                page={page}
                width={pageWidth}
                keyHeight={keyHeight}
                // Off-screen pages keep their place but not a screen reader's or Tab's attention.
                hidden={index !== shownIndex}
                touch={touch}
                lift={lift?.page.id === page.id ? lift : null}
                sendKeyProps={sendKeyProps}
                onSendKey={onSendKey}
                onHoldKey={holdKey}
                onEmptySlot={(pageId) => setSlot({ pageId, keyId: null })}
                onHistory={() => setHistoryOpen(true)}
                onShortcuts={onShortcuts}
                onNumberPad={() => setNumbersOpen(true)}
              />
            ))}
          </ScrollView>
          {short ? status : null}
        </View>
        {short ? dots : null}
      </View>
      {short ? (
        <View style={styles.sideControls}>
          <View style={styles.sideRow}>{padButtons}</View>
          <View style={styles.sideRow}>{controls?.trailing}</View>
        </View>
      ) : (
        <View style={styles.strip}>
          <View style={styles.stripMain}>
            <View
              style={[styles.stripMain, statusShown && styles.hidden]}
              pointerEvents={statusShown ? 'none' : 'auto'}
            >
              {padButtons}
              {dots}
            </View>
            {status}
          </View>
          {/* As wide as the buttons at the other end, so the dots sit in the middle. */}
          {controls?.trailing ?? <View style={styles.stripSpacer} />}
        </View>
      )}
      <KeyPadKeySheet
        slot={slot}
        pages={pages}
        customKeys={customKeys}
        onClose={() => setSlot(null)}
      />
      <KeyPadOptionsSheet
        visible={optionsOpen}
        pad={pad}
        customKeys={customKeys}
        onClose={() => setOptionsOpen(false)}
      />
      <KeyPadNumberSheet
        visible={numbersOpen}
        autoEnter={pad.numAutoEnter !== false}
        onClose={() => setNumbersOpen(false)}
        onSend={(text, enter) => sendNumber(controller, text, enter)}
      />
      <MobileTerminalHistorySheet
        visible={historyOpen}
        activeHandle={controller.activeHandle}
        canSend={canSend}
        isBracketedPaste={() => isActiveTerminalBracketedPaste(controller)}
        onClose={() => setHistoryOpen(false)}
        onSend={(text, options) => sendTerminalHistoryText(controller, text, options)}
      />
    </View>
  )
}
