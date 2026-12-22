import { describe, expect, it } from 'vitest'
import { HOST_ONLINE, stepHostOffline, type HostOfflineTrack } from './host-offline-track'

type Input = Parameters<typeof stepHostOffline>[1]

function run(steps: (Partial<Input> & { now: number })[]): HostOfflineTrack[] {
  let track = HOST_ONLINE
  return steps.map((step) => {
    track = stepHostOffline(track, {
      state: 'connected',
      wasConnected: true,
      refused: false,
      background: false,
      resumedAt: null,
      ...step
    }).next
    return track
  })
}

describe('stepHostOffline', () => {
  it('never shows a drop that heals within the grace', () => {
    const tracks = run([
      { now: 0 },
      { now: 1_000, state: 'reconnecting' },
      { now: 5_900, state: 'connecting' },
      { now: 5_950 }
    ])
    expect(tracks.some((track) => track.offline)).toBe(false)
  })

  it('stays offline from the first drop through every redial until it connects', () => {
    const tracks = run([
      { now: 1_000, state: 'reconnecting' },
      { now: 6_000, state: 'connecting' },
      { now: 9_000, state: null },
      { now: 12_000, state: 'handshaking' },
      { now: 13_000 }
    ])
    expect(tracks.map((track) => track.offline)).toEqual([false, true, true, true, false])
    expect(tracks[3]!.downSince).toBe(1_000)
  })

  it('does not count the time the phone itself was asleep', () => {
    const tracks = run([
      { now: 1_000, state: 'disconnected' },
      { now: 60_000, state: 'reconnecting', resumedAt: 59_000 },
      { now: 64_000, state: 'reconnecting', resumedAt: 59_000 }
    ])
    expect(tracks.map((track) => track.offline)).toEqual([false, false, true])
  })
})
