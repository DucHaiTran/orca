import { describe, expect, it } from 'vitest'
import type { Translate } from '../i18n/mobile-i18n'
import { hostStatusSchema } from '../transport/hosts/host-status-reply-schema'
import { hostVersionFromStatus, hostVersionLabel } from './host-version-label'

const t = ((_key: string, text: string) => text) as Translate
const label = (status: Record<string, unknown>) => {
  const version = hostVersionFromStatus(hostStatusSchema.parse(status))
  return version && hostVersionLabel(version, t)
}

describe('host version', () => {
  it('names a build only as far as the host said which one it is', () => {
    const commit = 'e43fc7084cb0000000000000000000000000abcd'
    const appVersion = '1.4.318'
    expect(label({ appVersion, appBuild: { name: 'dev', commit, branch: 'x' } })).toBe(
      '1.4.318 · dev e43fc70'
    )
    expect(label({ appVersion, appBuild: { name: 'official', commit, branch: null } })).toBe(
      '1.4.318'
    )
    expect(label({ appVersion, appBuild: { name: 'dev', commit: 'not a commit' } })).toBe('1.4.318')
    expect(label({ appVersion })).toBe('1.4.318')
    expect(
      label({
        appVersion,
        remoteUpdateSupport: { installMode: 'x', automatic: false, reason: 'unpackaged-build' }
      })
    ).toBe('1.4.318 · self-built')
    expect(label({})).toBeNull()
  })
})
