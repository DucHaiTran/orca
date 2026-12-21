/** Why a remote cannot take a name; null when it can. */
export type GitRemoteNameProblem = 'empty' | 'invalid' | 'duplicate'

// Git's own test: `refs/remotes/<name>/x` must be a valid ref (git-check-ref-format), and argv must not read it as a flag.
export function isValidGitRemoteName(name: string): boolean {
  if (!name || name.length > 255 || name.startsWith('-') || name.endsWith('.')) {
    return false
  }
  for (let i = 0; i < name.length; i++) {
    const code = name.charCodeAt(i)
    if (code <= 0x20 || code === 0x7f) {
      return false
    }
  }
  if (/[~^:?*[\\]|\.\.|@\{|\s/.test(name)) {
    return false
  }
  return name
    .split('/')
    .every((part) => part !== '' && !part.startsWith('.') && !part.endsWith('.lock'))
}

/** Checks a remote's new name against git's rules and the repository's other remotes. */
export function gitRemoteNameProblem(
  name: string,
  others: readonly string[]
): GitRemoteNameProblem | null {
  const trimmed = name.trim()
  if (!trimmed) {
    return 'empty'
  }
  if (!isValidGitRemoteName(trimmed)) {
    return 'invalid'
  }
  // Remotes share a folder under refs/remotes, which macOS and Windows match without case.
  return others.some((other) => other.toLowerCase() === trimmed.toLowerCase()) ? 'duplicate' : null
}
