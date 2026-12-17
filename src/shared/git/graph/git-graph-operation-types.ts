export type GitGraphRemote = {
  name: string
  fetchUrl: string
  pushUrl: string
}

export type GitGraphOperationResult = {
  outcome: 'landed' | 'conflicted'
  message?: string
}

export type GitGraphQueryResult =
  | { kind: 'remotes'; remotes: GitGraphRemote[] }
  | { kind: 'forkPoint'; commitId: string | null }

/** A fork point is a commit on HEAD's first-parent chain with another child than its chain successor. */
export function findGitForkPoint(
  chain: readonly string[],
  parentLines: readonly string[],
  after: string | null,
  older: boolean
): string | null {
  const chainIndex = new Map<string, number>()
  chain.forEach((hash, index) => chainIndex.set(hash, index))
  const isForkPoint = new Set<number>()
  for (const line of parentLines) {
    const hashes = line.trim().split(' ')
    const childIndex = chainIndex.get(hashes[0] ?? '')
    for (let i = 1; i < hashes.length; i++) {
      const parentIndex = chainIndex.get(hashes[i]!)
      if (parentIndex !== undefined && !(i === 1 && childIndex === parentIndex - 1)) {
        isForkPoint.add(parentIndex)
      }
    }
  }
  const forkPoints: string[] = []
  for (let i = 1; i < chain.length; i++) {
    if (isForkPoint.has(i)) {
      forkPoints.push(chain[i]!)
    }
  }
  if (forkPoints.length === 0) {
    return null
  }
  const afterIndex = after ? chainIndex.get(after) : undefined
  if (afterIndex === undefined) {
    return forkPoints[0]!
  }
  if (older) {
    return forkPoints.find((hash) => chainIndex.get(hash)! > afterIndex) ?? forkPoints.at(-1)!
  }
  for (let j = forkPoints.length - 1; j >= 0; j--) {
    if (chainIndex.get(forkPoints[j]!)! < afterIndex) {
      return forkPoints[j]!
    }
  }
  return forkPoints[0]!
}
