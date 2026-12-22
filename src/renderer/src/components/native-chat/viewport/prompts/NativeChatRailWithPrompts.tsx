import { useEffect, useState, type ComponentProps, type RefObject } from 'react'
import { NativeChatMessageRail as Rail } from '../rail/NativeChatMessageRail'
import type { NativeChatLiveSession } from '../../session/terminal/read/native-chat-live-session-contract'
import { NativeChatPromptsDialog } from './NativeChatPromptsDialog'
import { onNativeChatPromptsRequest } from './native-chat-prompts-request'

/** The rail beside a transcript, and the full list of the same prompts the pane's menu opens. */
export function NativeChatMessageRail({
  session,
  scrollRef,
  ...props
}: ComponentProps<typeof Rail> & {
  session: NativeChatLiveSession
  scrollRef: RefObject<HTMLDivElement | null>
}) {
  const [open, setOpen] = useState(false)
  useEffect(
    () =>
      scrollRef.current
        ? onNativeChatPromptsRequest(scrollRef.current, () => setOpen(true))
        : undefined,
    [scrollRef]
  )
  return (
    <>
      <Rail {...props} />
      {open ? (
        <NativeChatPromptsDialog
          items={props.rail.items}
          activeId={props.rail.activeId}
          messages={session.messages}
          onClose={() => setOpen(false)}
          onPick={(item) => {
            setOpen(false)
            props.onSelect(item)
          }}
        />
      ) : null}
    </>
  )
}
