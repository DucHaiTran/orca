import type { CSSProperties } from 'react'
import { useAppStore } from '@/store'
import { cn } from '@/lib/class-names'
import {
  HOST_PALETTE,
  assignHostColorSlots,
  hostColorSlot
} from '../../../../shared/host-colors/host-color-palette'
import {
  LOCAL_EXECUTION_HOST_ID,
  toRuntimeExecutionHostId,
  type ExecutionHostId
} from '../../../../shared/execution-host/execution-host'

/** The host's palette slot among the computers this window knows, so two of them never share one. */
export function useHostColorSlot(hostId: ExecutionHostId): number {
  return useAppStore((state) => {
    const known = [
      LOCAL_EXECUTION_HOST_ID,
      ...(state.runtimeEnvironments ?? []).map((env) => toRuntimeExecutionHostId(env.id)),
      hostId
    ]
    return assignHostColorSlots(known).get(hostId) ?? hostColorSlot(hostId)
  })
}

/** Inline vars for a host's tone: `--host-tone-light` / `--host-tone-dark`, picked by the theme. */
export function hostToneStyle(slot: number): CSSProperties {
  const tone = HOST_PALETTE[slot] ?? HOST_PALETTE[0]!
  return {
    '--host-tone-light': tone.light,
    '--host-tone-dark': tone.dark
  } as CSSProperties
}

export const HOST_TONE_TEXT = 'text-[var(--host-tone-light)] dark:text-[var(--host-tone-dark)]'

export function HostColorDot({
  hostId,
  className
}: {
  hostId: ExecutionHostId
  className?: string
}): React.JSX.Element {
  const slot = useHostColorSlot(hostId)
  return (
    <span
      aria-hidden
      style={hostToneStyle(slot)}
      className={cn(
        'inline-block size-2 shrink-0 rounded-full bg-[var(--host-tone-light)] dark:bg-[var(--host-tone-dark)]',
        className
      )}
    />
  )
}
