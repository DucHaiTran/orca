import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer'
import { afterEach, expect, it, vi } from 'vitest'
import { RecentComputerHeader } from './RecentComputerHeader'

vi.mock('react-native', () => ({
  View: 'View',
  Text: 'Text',
  Pressable: 'Pressable',
  Platform: { OS: 'android', select: (o: Record<string, unknown>) => o.android ?? o.default },
  StyleSheet: { create: (styles: unknown) => styles, absoluteFill: { position: 'absolute' } },
  useColorScheme: () => 'dark',
  AppState: { addEventListener: () => ({ remove() {} }) },
  Appearance: { getColorScheme: () => 'dark', addChangeListener: () => ({ remove() {} }) }
}))
vi.mock('lucide-react-native', () => ({
  ChevronDown: 'ChevronDown',
  ChevronRight: 'ChevronRight',
  Monitor: 'Monitor'
}))
vi.mock('../../i18n/use-mobile-translation', () => ({
  useMobileTranslation: () => (_key: string, fallback: string, values?: Record<string, unknown>) =>
    fallback.replace(/{{(\w+)}}/g, (_match, name: string) => String(values?.[name]))
}))
vi.mock('../../host-descriptors/HostVersionText', () => ({ HostVersionText: 'HostVersionText' }))
vi.mock('../../host-descriptors/host-colors', () => ({ useHostColor: () => 'violet' }))
vi.mock('./use-recent-host-name', () => ({ useRecentHostName: () => 'Studio' }))
vi.mock('./RecentStatusDot', () => ({ RecentStatusDot: 'RecentStatusDot' }))

let renderer: ReactTestRenderer | undefined
afterEach(() => act(() => renderer?.unmount()))

function pressableAround(node: ReactTestInstance): ReactTestInstance | null {
  let at: ReactTestInstance | null = node
  while (at && String(at.type) !== 'Pressable') {
    at = at.parent
  }
  return at
}

it('opens the computer from its name only, and folds from the rest of the line', () => {
  const onOpen = vi.fn()
  const onToggle = vi.fn()
  act(() => {
    renderer = create(
      <RecentComputerHeader
        hostId="h1"
        folded
        count={3}
        busiest="waiting"
        onOpen={onOpen}
        onToggle={onToggle}
      />
    )
  })
  const { root } = renderer!
  const buttons = root.findAll((node) => String(node.type) === 'Pressable')
  expect(buttons.map((button) => button.props.accessibilityLabel)).toEqual([
    expect.stringMatching(/^Studio, 3 in Recent, /),
    'Open Studio'
  ])
  const [fold, name] = buttons
  expect(fold!.props.accessibilityState).toEqual({ expanded: false })

  name!.props.onPress()
  expect([onOpen.mock.calls.length, onToggle.mock.calls.length]).toEqual([1, 0])
  fold!.props.onPress()
  expect([onOpen.mock.calls.length, onToggle.mock.calls.length]).toEqual([1, 1])

  // The rest of the line lets its touches through to the fold button under it.
  for (const type of ['HostVersionText', 'ChevronRight', 'Monitor']) {
    const node = root.find((candidate) => String(candidate.type) === type)
    expect(pressableAround(node)).toBeNull()
    expect(node.parent!.props.pointerEvents).toBe('none')
  }
})
