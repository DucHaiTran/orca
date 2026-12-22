import type { ComponentProps } from 'react'
import { ShellAttachmentControls } from './ShellAttachmentControls'
import { ShellRecentButton } from './ShellRecentButton'
import type { ShellAttachments } from './use-shell-attachments'

/** What the shell draws over a painted page. */
export function ShellPageControls({ hidden, ...props }: Controls & { hidden: boolean }) {
  return hidden ? null : <Controls {...props} />
}

type Controls = { recent: boolean; attachments: ShellAttachments } & ComponentProps<
  typeof ShellRecentButton
>

function Controls({ recent, attachments, ...bar }: Controls) {
  return (
    <>
      {recent ? <ShellRecentButton {...bar} /> : null}
      <ShellAttachmentControls insets={bar.insets} attachments={attachments} />
    </>
  )
}
