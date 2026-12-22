import type { Worktree } from '../workspace-list/workspace-list-types'
import { WorktreeMissingFolder } from './WorktreeMissingFolder'
import { WorktreeUnsavedName } from './WorktreeUnsavedName'

/** The lines under a row's name that say something is off: a lost folder, a rename not taken yet. */
export function WorktreeRowNotes({ item, unsavedName }: { item: Worktree; unsavedName?: string }) {
  return (
    <>
      <WorktreeMissingFolder item={item} />
      {unsavedName ? <WorktreeUnsavedName name={unsavedName} /> : null}
    </>
  )
}
