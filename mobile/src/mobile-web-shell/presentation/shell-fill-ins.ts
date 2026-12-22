import { useMemo, useSyncExternalStore } from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'
import type { Translate } from '../../i18n/mobile-i18n'

/** What the app adds over a page that lacks it: one from an older Orca, or from the original one. */
export const SHELL_FILL_INS = [
  'recentButton',
  'imageRemove',
  'imageCount',
  'movedButtons',
  'chatHistory',
  'imageSwipe'
] as const
export type ShellFillIn = (typeof SHELL_FILL_INS)[number]

/** Drawn by the app, so yellow says it; the rest have nothing to colour and are told once instead. */
export function fillInIsYellow(fillIn: ShellFillIn): boolean {
  return fillIn === 'recentButton' || fillIn === 'imageRemove' || fillIn === 'imageCount'
}

/** `build` is the page build they were seen on: another one starts the list over. */
export type HostFillIns = { build: string; used: ShellFillIn[] }

const STORAGE_KEY = 'orca:shellFillIns'
let hosts: Readonly<Record<string, HostFillIns>> = {}
let loading: Promise<void> | null = null
const listeners = new Set<() => void>()

function readHost(value: unknown): HostFillIns | null {
  const held = value as Partial<HostFillIns> | null
  return typeof held?.build === 'string' && Array.isArray(held.used)
    ? { build: held.build, used: SHELL_FILL_INS.filter((id) => held.used?.includes(id)) }
    : null
}

function load(): Promise<void> {
  loading ??= AsyncStorage.getItem(STORAGE_KEY)
    .then((raw) => {
      const stored: Record<string, unknown> = raw ? JSON.parse(raw) : {}
      set(
        Object.fromEntries(
          Object.entries(stored).flatMap(([hostId, value]) => {
            const held = readHost(value)
            return held ? [[hostId, held]] : []
          })
        )
      )
    })
    .catch(() => {})
  return loading
}

function set(next: typeof hosts): void {
  hosts = next
  for (const listener of listeners) {
    listener()
  }
}

function save(next: typeof hosts): void {
  set(next)
  void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {})
}

/** Notes fill-ins in use on this page build and returns the ones first seen on it. */
export function addFillIns(
  held: HostFillIns | undefined,
  build: string,
  seen: readonly ShellFillIn[]
): { next: HostFillIns; fresh: ShellFillIn[] } {
  const used = held?.build === build ? held.used : []
  const fresh = seen.filter((id) => !used.includes(id))
  return {
    next: { build, used: SHELL_FILL_INS.filter((id) => used.includes(id) || fresh.includes(id)) },
    fresh
  }
}

export async function noteShellFillIns(
  hostId: string,
  build: string,
  seen: readonly ShellFillIn[]
): Promise<ShellFillIn[]> {
  await load()
  const { next, fresh } = addFillIns(hosts[hostId], build, seen)
  if (fresh.length > 0) {
    save({ ...hosts, [hostId]: next })
  }
  return fresh
}

/** The page has everything itself now, so an updated computer's list empties. */
export async function clearShellFillIns(hostId: string, build: string): Promise<void> {
  await load()
  const held = hosts[hostId]
  if (held && held.build !== build) {
    forget(hostId)
  }
}

function forget(hostId: string): void {
  save(Object.fromEntries(Object.entries(hosts).filter(([id]) => id !== hostId)))
}

export function forgetShellFillIns(hostId: string): void {
  void load().then(() => {
    if (hosts[hostId]) {
      forget(hostId)
    }
  })
}

function subscribe(listener: () => void): () => void {
  void load()
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

const NONE: readonly ShellFillIn[] = []

export function useShellFillIns(hostId: string): readonly ShellFillIn[] {
  const held = useSyncExternalStore(
    subscribe,
    () => hosts[hostId],
    () => undefined
  )
  return useMemo(() => held?.used ?? NONE, [held])
}

export function shellFillInLabel(fillIn: ShellFillIn, t: Translate): string {
  switch (fillIn) {
    case 'recentButton':
      return t('shellFillIn.recentButton', 'Recent button')
    case 'imageRemove':
      return t('shellFillIn.imageRemove', 'Remove button on an attached image')
    case 'imageCount':
      return t('shellFillIn.imageCount', 'Count of attached images')
    case 'movedButtons':
      return t('shellFillIn.movedButtons', 'Top bar buttons moved beside Back')
    case 'chatHistory':
      return t('shellFillIn.chatHistory', 'Chats saved to Recent')
    case 'imageSwipe':
      return t('shellFillIn.imageSwipe', 'Swipe between attached images')
  }
}
