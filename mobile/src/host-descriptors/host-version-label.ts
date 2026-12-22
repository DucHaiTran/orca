import type { Translate } from '../i18n/mobile-i18n'
import type { HostStatusReply } from '../transport/hosts/host-status-reply-schema'
import { normalizeHostAppVersion } from './host-app-version'

/** What a computer said about its Orca when it last connected. */
export type HostVersion = {
  version: string
  /** Sent by newer hosts only: which build of that version. */
  build?: { name: string; commit: string; branch: string | null }
  /** Built on that computer, not an official release; older hosts say only this. */
  selfBuilt?: true
}

const COMMIT = /^[0-9a-f]{7,40}$/
const BUILD_NAME = /^[\w.-]{1,24}$/
const SHORT_COMMIT = 7

export function hostVersionFromStatus(status: HostStatusReply): HostVersion | null {
  const version = normalizeHostAppVersion(status.appVersion)
  if (!version) {
    return null
  }
  const build = status.appBuild
  if (build && BUILD_NAME.test(build.name) && COMMIT.test(build.commit)) {
    return {
      version,
      build: { name: build.name, commit: build.commit, branch: build.branch?.slice(0, 200) ?? null }
    }
  }
  return status.remoteUpdateSupport?.reason === 'unpackaged-build'
    ? { version, selfBuilt: true }
    : { version }
}

/** One short line, e.g. "1.4.318 · dev e43fc70"; an official release is its number alone. */
export function hostVersionLabel({ version, build, selfBuilt }: HostVersion, t: Translate): string {
  if (build && build.name !== 'official') {
    return `${version} · ${build.name} ${build.commit.slice(0, SHORT_COMMIT)}`
  }
  return selfBuilt ? `${version} · ${t('host.version.selfBuilt', 'self-built')}` : version
}
