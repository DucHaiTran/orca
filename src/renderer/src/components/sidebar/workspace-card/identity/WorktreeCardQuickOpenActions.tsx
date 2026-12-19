import { FolderTree, GitGraph, History } from 'lucide-react'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { appStoreActions } from '@/store/actions'
import { activateAndRevealWorkspace } from '@/lib/workspace/activation/worktree-activation'
import { openGitGraph } from '@/lib/source-control/graph/git-graph-tab'
import type { ExecutionHostId } from '../../../../../../shared/execution-host/execution-host'

type QuickOpen = 'vault' | 'git-graph' | 'explorer'

function quickOpen(worktreeId: string, hostId: ExecutionHostId | undefined, target: QuickOpen) {
  const activated = hostId
    ? activateAndRevealWorkspace(worktreeId, { executionHostId: hostId })
    : activateAndRevealWorkspace(worktreeId)
  if (!activated) {
    return
  }
  if (target === 'git-graph') {
    void openGitGraph(worktreeId)
    return
  }
  appStoreActions.setRightSidebarOpen(true)
  appStoreActions.setRightSidebarTab(target)
}

/** Agent history, Git Graph and Files for this workspace, shown while the card is hovered or focused. */
export function WorktreeCardQuickOpenActions({
  worktreeId,
  hostId,
  isFolder,
  clearDelete = false,
  onPointerDown
}: {
  /** In the title row, leave room for the hover delete button that covers the row's end. */
  clearDelete?: boolean
  worktreeId: string
  hostId: ExecutionHostId | undefined
  isFolder: boolean
  onPointerDown: React.PointerEventHandler<HTMLButtonElement>
}): React.JSX.Element {
  const t = useTranslate()
  const actions: { target: QuickOpen; label: string; Icon: typeof History }[] = [
    {
      target: 'vault',
      label: t('workspaceCard.quick.agentHistory', 'Agent history'),
      Icon: History
    },
    ...(isFolder
      ? []
      : [
          {
            target: 'git-graph' as const,
            label: t('workspaceCard.quick.gitGraph', 'Git Graph'),
            Icon: GitGraph
          }
        ]),
    { target: 'explorer', label: t('workspaceCard.quick.files', 'Files'), Icon: FolderTree }
  ]
  return (
    <span
      className={cn(
        'ml-auto inline-flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity',
        'group-hover/worktree-card:opacity-100 group-focus-within/worktree-card:opacity-100',
        clearDelete && 'mr-5'
      )}
    >
      {actions.map(({ target, label, Icon }) => (
        <Tooltip key={target}>
          <TooltipTrigger asChild>
            <button
              type="button"
              aria-label={label}
              onPointerDown={onPointerDown}
              onClick={(event) => {
                event.stopPropagation()
                quickOpen(worktreeId, hostId, target)
              }}
              className="inline-flex size-4 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-accent hover:text-foreground active:bg-accent/70 focus-visible:opacity-100"
            >
              <Icon className="size-3" />
            </button>
          </TooltipTrigger>
          <TooltipContent side="bottom" sideOffset={6}>
            {label}
          </TooltipContent>
        </Tooltip>
      ))}
    </span>
  )
}
