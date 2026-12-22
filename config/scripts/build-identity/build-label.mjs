import { execFileSync } from 'node:child_process'

/** Which Orca this build is, for telling apart two hosts of one version: its name, and the branch it came from. */
export function resolveBuildLabel(identity = process.env.ORCA_BUILD_IDENTITY) {
  if (identity === 'stable' || identity === 'rc') {
    return { name: 'official', branch: null }
  }
  let branch = ''
  try {
    branch = execFileSync('git', ['branch', '--show-current'], { encoding: 'utf8' }).trim()
  } catch {
    // A label only: a build without a branch still has its commit.
  }
  return { name: /(^|\/)stable$/.test(branch) ? 'stable' : 'dev', branch: branch || null }
}
