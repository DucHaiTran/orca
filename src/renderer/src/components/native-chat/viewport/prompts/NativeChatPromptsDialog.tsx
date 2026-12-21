import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ArrowDownToLine, ArrowUpToLine, ChevronDown, Copy } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useIntlLocale, useTranslate } from '@/i18n/use-translate'
import { useNowSnapshot } from '@/lib/window-activity/use-now'
import { cn } from '@/lib/class-names'
import { useNativeChatVisualOwner } from '@/components/native-chat/media/visuals/native-chat-visual-owner'
import { readStructuredAgentSessionItem } from '@/runtime/native-chat/journal/structured-agent-session-journal-reads'
import { projectStructuredItemToNativeChat } from '../../../../../../shared/agent-session/view/structured-agent-session-projection'
import type { NativeChatMessage } from '../../../../../../shared/native-chat/native-chat-types'
import {
  getNativeChatMessageDay,
  getNativeChatMessageTimeFormatter
} from '../../../../../../shared/native-chat/transcript/messages/native-chat-message-time'
import { nativeChatPromptText } from '../../../../../../shared/native-chat/transcript/messages/native-chat-prompt-text'
import type { NativeChatRailItem } from '../rail/native-chat-message-rail-items'
import { nativeChatRailItemLabel } from '../rail/native-chat-rail-item-label'

type Props = {
  /** Every prompt of the conversation, loaded or not, oldest first. */
  items: readonly NativeChatRailItem[]
  activeId: string | null
  messages: readonly NativeChatMessage[]
  onPick: (item: NativeChatRailItem) => void
  onClose: () => void
}

/** Your prompts: every one you sent, in order; picking one scrolls the chat to it. */
export function NativeChatPromptsDialog({ items, activeId, messages, onPick, onClose }: Props) {
  const t = useTranslate()
  const locale = useIntlLocale()
  const owner = useNativeChatVisualOwner()
  const listRef = useRef<HTMLOListElement | null>(null)
  const today = useNowSnapshot(30_000, getNativeChatMessageDay)
  const times = useMemo(() => getNativeChatMessageTimeFormatter(locale, today), [locale, today])
  // Opens on the prompt the reader is at, or on the newest.
  useLayoutEffect(() => {
    const list = listRef.current
    const at = list?.querySelector('[data-active]') ?? list?.lastElementChild
    at?.scrollIntoView({ block: 'center' })
  }, [])
  const goTo = (edge: 'first' | 'last') => {
    const list = listRef.current
    const row = edge === 'first' ? list?.firstElementChild : list?.lastElementChild
    row?.scrollIntoView({ block: 'nearest' })
  }
  const fullText = async (item: NativeChatRailItem): Promise<string> => {
    const loaded = messages.find((message) => message.id === item.id)
    if (loaded && !loaded.shortened) {
      return nativeChatPromptText(loaded) || item.text
    }
    // An older prompt's row holds only its preview.
    const read = owner
      ? await readStructuredAgentSessionItem(owner.target, owner.sessionId, item.id)
      : null
    const message = read ? projectStructuredItemToNativeChat(read) : null
    return (message && nativeChatPromptText(message)) || item.text
  }
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="flex max-h-[min(720px,calc(100vh-4rem))] max-w-xl flex-col sm:max-w-xl"
        aria-describedby={undefined}
      >
        <DialogHeader className="flex-row items-center gap-2 pr-8">
          <span className="flex min-w-0 flex-1 flex-col">
            <DialogTitle>{t('components.native-chat.prompts.title', 'Your prompts')}</DialogTitle>
            <span className="text-xs text-muted-foreground tabular-nums">
              {t('components.native-chat.prompts.count', '{{total}} prompts', {
                total: items.length
              })}
            </span>
          </span>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t('components.native-chat.prompts.oldest', 'Go to oldest')}
            onClick={() => goTo('first')}
          >
            <ArrowUpToLine />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t('components.native-chat.prompts.newest', 'Go to newest')}
            onClick={() => goTo('last')}
          >
            <ArrowDownToLine />
          </Button>
        </DialogHeader>
        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t('components.native-chat.prompts.none', 'No prompts yet')}
          </p>
        ) : null}
        <ol ref={listRef} className="scrollbar-sleek flex min-h-0 flex-col gap-1 overflow-y-auto">
          {items.map((item, index) => (
            <PromptRow
              key={item.id}
              item={item}
              index={index}
              active={item.id === activeId}
              time={item.timestamp === null ? null : times.format(new Date(item.timestamp))}
              fullText={fullText}
              onPick={onPick}
            />
          ))}
        </ol>
      </DialogContent>
    </Dialog>
  )
}

function PromptRow({
  item,
  index,
  active,
  time,
  fullText,
  onPick
}: {
  item: NativeChatRailItem
  index: number
  active: boolean
  time: string | null
  fullText: (item: NativeChatRailItem) => Promise<string>
  onPick: (item: NativeChatRailItem) => void
}) {
  const t = useTranslate()
  const [full, setFull] = useState<string | null>(null)
  const failed = () =>
    toast.error(t('components.native-chat.prompts.readFailed', 'Couldn’t read this prompt'))
  const copy = async () => {
    try {
      await window.api.ui.writeClipboardText(await fullText(item))
      toast.success(t('components.native-chat.prompts.copied', 'Prompt copied'))
    } catch {
      failed()
    }
  }
  const toggle = async () => {
    if (full !== null) {
      setFull(null)
      return
    }
    try {
      setFull(await fullText(item))
    } catch {
      failed()
    }
  }
  return (
    <li
      data-active={active || undefined}
      className="flex shrink-0 items-start gap-1 rounded-md px-2 py-1.5 [contain-intrinsic-size:auto_76px] [content-visibility:auto] hover:bg-accent data-active:bg-accent"
    >
      <button
        type="button"
        aria-current={active || undefined}
        className="flex min-w-0 flex-1 cursor-pointer flex-col gap-0.5 rounded-sm text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        onClick={() => onPick(item)}
      >
        <span className="text-xs text-muted-foreground tabular-nums">
          {time ? `${index + 1} · ${time}` : index + 1}
        </span>
        <span
          className={cn(
            'text-sm [overflow-wrap:anywhere]',
            full === null ? 'line-clamp-3' : 'whitespace-pre-wrap'
          )}
        >
          {full ?? nativeChatRailItemLabel(item, t)}
        </span>
        {item.reply ? (
          <span className="line-clamp-1 text-xs text-muted-foreground">{item.reply}</span>
        ) : null}
      </button>
      <Button
        variant="ghost"
        size="icon-xs"
        aria-expanded={full !== null}
        aria-label={
          full === null
            ? t('components.native-chat.prompts.expand', 'Show full prompt')
            : t('components.native-chat.prompts.collapse', 'Show less')
        }
        onClick={() => void toggle()}
      >
        <ChevronDown className={cn('size-3.5', full !== null && 'rotate-180')} />
      </Button>
      <Button
        variant="ghost"
        size="icon-xs"
        aria-label={t('components.native-chat.prompts.copy', 'Copy prompt')}
        onClick={() => void copy()}
      >
        <Copy className="size-3.5" />
      </Button>
    </li>
  )
}
