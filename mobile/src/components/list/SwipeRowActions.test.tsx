import { act, create, type ReactTestRenderer } from 'react-test-renderer'
import { afterEach, expect, it, vi } from 'vitest'
import { SwipeRowActions } from './SwipeRowActions'

type Handler = (event: { translationX: number; velocityX: number }, success: boolean) => void
const pan = vi.hoisted(() => ({
  handlers: {} as Record<string, Handler>,
  offsets: [] as { value: number }[]
}))

vi.mock('react-native', () => ({
  Pressable: 'Pressable',
  Text: 'Text',
  Dimensions: { get: () => ({ width: 400 }) },
  I18nManager: { isRTL: false },
  Platform: { OS: 'android', select: (o: Record<string, unknown>) => o.android ?? o.default },
  StyleSheet: { create: (styles: unknown) => styles },
  useColorScheme: () => 'dark',
  AppState: { addEventListener: () => ({ remove() {} }) },
  Appearance: { getColorScheme: () => 'dark', addChangeListener: () => ({ remove() {} }) }
}))
vi.mock('react-native-gesture-handler', () => {
  const gesture: Record<string, unknown> = {}
  for (const name of ['enabled', 'activeOffsetX', 'failOffsetY']) {
    gesture[name] = () => gesture
  }
  for (const name of ['onBegin', 'onUpdate', 'onEnd']) {
    gesture[name] = (handler: Handler) => {
      pan.handlers[name] = handler
      return gesture
    }
  }
  return { Gesture: { Pan: () => gesture }, GestureDetector: 'GestureDetector' }
})
vi.mock('react-native-reanimated', async () => {
  const { useState } = await import('react')
  return {
    default: { View: 'AnimatedView' },
    ReduceMotion: { Never: 'never' },
    runOnJS: (fn: unknown) => fn,
    useAnimatedStyle: () => ({}),
    useSharedValue: (initial: unknown) => {
      const [shared] = useState(() => {
        const made = { value: initial }
        pan.offsets.push(made as { value: number })
        return made
      })
      return shared
    },
    withSpring: (to: number) => to,
    withTiming: (to: number) => to
  }
})
vi.mock('../../platform/accessibility/use-reduced-motion', () => ({ useReduceMotion: () => true }))
vi.mock('../../platform/haptics/haptics', () => ({ triggerEdgeBump: () => {} }))

let renderer: ReactTestRenderer | undefined
afterEach(() => {
  act(() => renderer?.unmount())
  pan.handlers = {}
  pan.offsets = []
})

function mount(onPress: () => void, onRight?: () => void) {
  const action = {
    label: 'Close',
    accessibilityLabel: 'Close session',
    icon: 'Icon' as never,
    background: 'red',
    foreground: 'white',
    onPress
  }
  act(() => {
    renderer = create(
      <SwipeRowActions
        leading={onRight && { ...action, label: 'Remove', onPress: onRight }}
        trailing={action}
        runsOnRelease
      >
        {() => null}
      </SwipeRowActions>
    )
  })
  // The first shared value is the row's offset.
  return pan.offsets[0]!
}

function swipe(translationX: number, success = true) {
  const event = { translationX, velocityX: -3000 }
  act(() => {
    pan.handlers.onBegin!(event, true)
    pan.handlers.onUpdate!(event, true)
    pan.handlers.onEnd!(event, success)
  })
}

it('asks only past the line, however fast the flick, and always springs the row back', () => {
  const ask = vi.fn()
  const offset = mount(ask)
  swipe(-100)
  expect([ask.mock.calls.length, offset.value]).toEqual([0, 0])
  // A drag the system took over, as for its Back gesture.
  swipe(-200, false)
  expect([ask.mock.calls.length, offset.value]).toEqual([0, 0])
  swipe(200)
  expect([ask.mock.calls.length, offset.value]).toEqual([0, 0])
  swipe(-120)
  expect([ask.mock.calls.length, offset.value]).toEqual([1, 0])
})

it('runs only the side it was swiped to', () => {
  const close = vi.fn()
  const remove = vi.fn()
  const offset = mount(close, remove)
  swipe(100)
  expect([close.mock.calls.length, remove.mock.calls.length, offset.value]).toEqual([0, 0, 0])
  swipe(120)
  expect([close.mock.calls.length, remove.mock.calls.length, offset.value]).toEqual([0, 1, 0])
  swipe(-120)
  expect([close.mock.calls.length, remove.mock.calls.length, offset.value]).toEqual([1, 1, 0])
})
