import { useEffect, useRef } from 'react'

/** The branch and head the PR reads by, kept through status unloads so its controller does not start cold. */
export function useLastPrIdentity(
  worktreeId: string,
  branch: string | null,
  head: string | null
): { branch: string | null; head: string | null } {
  const lastBranch = useRef<string | null>(null)
  const lastHead = useRef<string | null>(null)
  useEffect(() => {
    lastBranch.current = null
    lastHead.current = null
  }, [worktreeId])
  // Update fallback identity after commit; discarded concurrent renders must not change it.
  useEffect(() => {
    if (branch) {
      lastBranch.current = branch
    }
    if (head) {
      lastHead.current = head
    }
  }, [branch, head])
  return { branch: lastBranch.current, head: lastHead.current }
}
