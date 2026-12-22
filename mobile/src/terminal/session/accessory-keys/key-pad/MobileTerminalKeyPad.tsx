import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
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
import { Check, ListTree, SlidersHorizontal, type LucideIcon } from 'lucide-react-native'
import { useKeyboardPersistingTaps } from '../../../../platform/keyboard/keyboard-persisting-taps'
import { useMobileTranslation } from '../../../../i18n/use-mobile-translation'
import { useThemedStyles } from '../../../../theme/themed-styles'
import { useMobileColors } from '../../../../theme/use-mobile-color-scheme'
import type { MobileSessionController } from '../../../../session/use-mobile-session-controller'
import { SIDEBAR_SWIPE_OWNER_ATTRIBUTE } from '../../../document/surface-input/sidebar-swipe-handoff'
import type { TerminalKeyPadSendKey } from '../../../key-input/terminal-key-pad-keys'
import {
  terminalKeyPadPages,
  visibleTerminalKeyPadPages,
  type TerminalKeyPad
} from '../../../key-input/terminal-key-pad'
import { MobileTerminalHistorySheet } from '../MobileTerminalHistorySheet'
import {
  isActiveTerminalBracketedPaste,
  sendTerminalHistoryText
} from '../send-terminal-history-text'
import { touchPoint, useTerminalKeyRowTouch, type KeyRowTouch } from '../use-terminal-key-row-touch'
import { keyPadIsShort, keyPadKeyHeight } from './key-pad-geometry'
import { keyPadStylesSheet } from './key-pad-styles'
import { KeyPadPageGrid } from './KeyPadPageGrid'
import { useKeyPadDrag } from './use-key-pad-drag'
import { KeyPadKeySheet, type KeyPadSlot } from './KeyPadKeySheet'
import { KeyPadOptionsSheet } from './KeyPadOptionsSheet'
import { KeyPadNumberSheet, sendNumber } from './KeyPadNumberSheet'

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

  const pagesRef = useRef<HostInstance>(null)
  const touch = useTerminalKeyRowTouch({
    scrollRef,
    latest: null,
    cancelAccessoryRepeat,
    followsPageTouch: true
  })
  const { rowTouchHandlers } = touch

  const [arranging, setArranging] = useState(false)
  const [slot, setSlot] = useState<KeyPadSlot | null>(null)
  const [optionsOpen, setOptionsOpen] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [numbersOpen, setNumbersOpen] = useState(false)
  const { lift, liftRef, fingerRef, putLift, stopTurn, holdKey, dragTo, drop } = useKeyPadDrag({
    pages,
    pageWidth,
    keyHeight,
    shownIndex,
    regionRef,
    pagesRef,
    showPage: (index) => {
      showPage(index, true)
      setPageIndex(index)
    },
    onEditKey: (pageId, keyId) => setSlot({ pageId, keyId })
  })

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
  const padButtons = arranging ? (
    stripButton(
      Check,
      t('session.terminalKeyPad.doneArranging', 'Done arranging'),
      () => {
        putLift(null)
        setArranging(false)
      },
      true
    )
  ) : (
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
          ref={pagesRef}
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
            stopTurn()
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
                dropIndex={lift?.toPageId === page.id && lift.dragged ? lift.over : null}
                carriedKeyId={lift && lift.page.id !== page.id ? lift.keyId : null}
                arranging={arranging}
                sendKeyProps={sendKeyProps}
                onSendKey={onSendKey}
                onHoldKey={holdKey}
                onEditKey={(userPage, keyId) => setSlot({ pageId: userPage.id, keyId })}
                onEmptySlot={(pageId, index) => setSlot({ pageId, keyId: null, index })}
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
        onSlot={setSlot}
      />
      <KeyPadOptionsSheet
        visible={optionsOpen}
        pad={pad}
        customKeys={customKeys}
        onClose={() => setOptionsOpen(false)}
        onArrange={() => {
          setOptionsOpen(false)
          setArranging(true)
        }}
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
