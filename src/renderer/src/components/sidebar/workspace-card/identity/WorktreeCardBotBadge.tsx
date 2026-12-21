import { Bot } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import type { Worktree } from '../../../../../../shared/worktree/types'

/** Title-row mark for a workspace a bot created or was handed, while that bot still owns it. */
export function WorktreeCardBotBadge({
  worktree
}: {
  worktree: Pick<Worktree, 'botOwner'>
}): React.JSX.Element | null {
  const t = useTranslate()
  if (!worktree.botOwner || worktree.botOwner.released) {
    return null
  }
  const label = t('components.worktreeCard.botWorkspace', 'Bot workspace')
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      data-worktree-card-bot-badge=""
      className="inline-flex size-4 shrink-0 items-center justify-center rounded-sm bg-muted text-muted-foreground"
    >
      <Bot className="size-3" aria-hidden="true" />
    </span>
  )
}
