import type { ComponentProps } from 'react'
import { ShellAttachmentControls } from './ShellAttachmentControls'
import { ShellRecentButton } from './ShellRecentButton'
import type { ShellAttachments } from './use-shell-attachments'

/** What the shell draws over a painted page. */
export function ShellPageControls({
  recent,
  attachments,
  ...bar
}: { recent: boolean; attachments: ShellAttachments } & ComponentProps<typeof ShellRecentButton>) {
  return (
    <>
      {recent ? <ShellRecentButton {...bar} /> : null}
      <ShellAttachmentControls insets={bar.insets} attachments={attachments} />
    </>
  )
}
