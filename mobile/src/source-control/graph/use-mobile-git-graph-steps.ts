import { useEffect, useRef, useState } from 'react'
import type { GitHistoryItemViewModel } from '../../../../src/shared/git/history/git-history-graph'
import type { Translate } from '../../i18n/mobile-i18n'
import { nextCommitOnBranch, previousCommitOnBranch } from './mobile-git-graph-model'

/** The toolbar's moves: HEAD (with a flash on its row), newer/older on the branch, and fork points. */
export function useMobileGitGraphSteps({
  rows,
  loaded,
  indexById,
  selectedId,
  headId,
  reveal,
  findForkPoint,
  showToast,
  t
}: {
  rows: readonly GitHistoryItemViewModel[]
  loaded: boolean
  indexById: ReadonlyMap<string, number>
  selectedId: string | null
  headId: string | undefined
  reveal: (id: string | null | undefined) => Promise<boolean>
  findForkPoint: (after: string | null, older: boolean) => Promise<string | null | undefined>
  showToast: (message: string) => void
  t: Translate
}) {
  const forkCursor = useRef<string | null>(null)
  const [flash, setFlash] = useState<{ id: string; token: number } | null>(null)
  const selectedIndex = selectedId ? (indexById.get(selectedId) ?? -1) : -1
  const goHead = () => {
    const id = headId ?? rows[0]?.historyItem.id
    void reveal(id).then((shown) => {
      if (shown && id) {
        setFlash((prev) => ({ id, token: (prev?.token ?? 0) + 1 }))
      }
    })
  }
  // The workspace's branch is what was asked for: start on its commit, wherever it sits.
  const startedOnHead = useRef(false)
  useEffect(() => {
    if (loaded && !startedOnHead.current) {
      startedOnHead.current = true
      goHead()
    }
  }, [loaded])
  const goOlder = () => {
    const parent = previousCommitOnBranch(rows, selectedIndex)
    if (!parent) {
      showToast(t('sourceControl.gitGraph.noOlder', 'No older commit on this branch.'))
      return
    }
    void reveal(parent)
  }
  const goNewer = () => {
    const index = nextCommitOnBranch(rows, selectedIndex)
    if (index === -1) {
      showToast(t('sourceControl.gitGraph.noNewer', 'No newer commit on this branch.'))
      return
    }
    void reveal(rows[index]!.historyItem.id)
  }
  const goForkPoint = async (older: boolean) => {
    const after =
      forkCursor.current && forkCursor.current === selectedId ? forkCursor.current : null
    const commitId = await findForkPoint(after, older)
    if (commitId === undefined) {
      return
    }
    if (commitId === null) {
      showToast(t('sourceControl.gitGraph.noForkPoint', 'This branch has no fork point.'))
      return
    }
    if (await reveal(commitId)) {
      forkCursor.current = commitId
    }
  }
  return { selectedIndex, flash, goHead, goOlder, goNewer, goForkPoint }
}
