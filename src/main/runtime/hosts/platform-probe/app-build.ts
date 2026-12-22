import type { RuntimeAppBuild } from '../../../../shared/remote-runtime/session-graph/runtime-session-contracts'

/** Which build this host runs, beside its version number; undefined where the bundle was not stamped. */
export function readAppBuild(): RuntimeAppBuild | undefined {
  if (typeof ORCA_BUILD_LABEL === 'undefined' || typeof ORCA_BUILD_COMMIT === 'undefined') {
    return undefined
  }
  return { ...ORCA_BUILD_LABEL, commit: ORCA_BUILD_COMMIT }
}
