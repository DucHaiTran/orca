import { useLatchedOpen } from '@/app-shell/root-surfaces/use-latched-open'
import React, { useState } from 'react'
import { ContextMenu, ContextMenuTrigger } from '@/components/ui/context-menu'
import { GitHistoryCommitContextMenu } from '@/components/right-sidebar/source-control/sync/git-history-commit-context-menu'
import { GitHistoryGraphSvg } from '@/components/right-sidebar/source-control/sync/git-history-graph-svg'
import { formatGitHistoryTimestamp } from '@/components/right-sidebar/source-control/sync/git-history-format'
import type { GitHistoryItem } from '../../../../../shared/git/history/git-history-types'
import { GitGraphCommitActionControls } from './git-graph-commit-action-controls'
import { GitGraphRefs } from './git-graph-ref-menu'
import { cn } from '@/lib/class-names'

type GitGraphRowProps = {
  viewModel: React.ComponentProps<typeof GitHistoryGraphSvg>['viewModel']
  virtualStart: number
  columns: string
  draftGraphWidth: number
  isSelected: boolean
  flashToken?: number
  showRemotes: boolean
  showWorktrees: boolean
  intlLocale: string
  currentRefId?: string
  workspaces: React.ComponentProps<typeof GitGraphRefs>['workspaces']
  commitActionSupport: React.ComponentProps<typeof GitGraphRefs>['support']
  actionsController: React.ComponentProps<typeof GitGraphRefs>['controller']
  onSelect: (id: string) => void
  onSwitchToWorkspace: React.ComponentProps<typeof GitGraphRefs>['onSwitch']
  onOpenCommitDiff: (item: GitHistoryItem) => Promise<void>
  onHandleCommitAction: React.ComponentProps<typeof GitHistoryCommitContextMenu>['onAction']
}

export const GitGraphRow = React.memo(function GitGraphRow({
  viewModel,
  virtualStart,
  columns,
  draftGraphWidth,
  isSelected,
  flashToken,
  showRemotes,
  showWorktrees,
  intlLocale,
  currentRefId,
  workspaces,
  commitActionSupport,
  actionsController,
  onSelect,
  onSwitchToWorkspace,
  onOpenCommitDiff,
  onHandleCommitAction
}: GitGraphRowProps): React.JSX.Element {
  const [menuOpen, setMenuOpen] = useState(false)
  const hasOpenedMenu = useLatchedOpen(menuOpen)
  const item = viewModel.historyItem
  const references = showRemotes
    ? item.references
    : item.references?.filter((ref) => !ref.id.startsWith('refs/remotes/'))

  return (
    <ContextMenu open={menuOpen} onOpenChange={setMenuOpen}>
      <ContextMenuTrigger asChild>
        <div
          className={cn(
            'absolute left-0 top-0 grid h-6 w-full cursor-default items-center px-3 text-xs hover:bg-accent active:bg-accent/80',
            isSelected && 'bg-accent'
          )}
          style={{
            transform: `translateY(${virtualStart}px)`,
            gridTemplateColumns: columns
          }}
          data-current={isSelected}
          onClick={() => onSelect(item.id)}
        >
          {flashToken !== undefined && (
            <span key={flashToken} aria-hidden className="git-graph-head-flash" />
          )}
          <div className="flex min-w-0 gap-1 overflow-hidden pr-2">
            {references && references.length > 0 ? (
              <GitGraphRefs
                controller={actionsController}
                support={commitActionSupport}
                onCheckout={(ref) => actionsController.requestBranch(item, ref)}
                workspaces={workspaces}
                references={references}
                showWorktrees={showWorktrees}
                onSwitch={onSwitchToWorkspace}
                currentRefId={currentRefId}
              />
            ) : null}
          </div>
          <div className="min-w-0 overflow-hidden">
            <GitHistoryGraphSvg viewModel={viewModel} visibleWidth={draftGraphWidth} />
          </div>
          <button
            className="min-w-0 truncate pr-3 text-left"
            title={item.message}
            onClick={() => onSelect(item.id)}
            onDoubleClick={() => void onOpenCommitDiff(item)}
          >
            {item.subject}
          </button>
          <span className="truncate pr-2 text-muted-foreground">{item.author}</span>
          <span className="truncate text-2xs text-muted-foreground">
            {formatGitHistoryTimestamp(item.timestamp, intlLocale)}
          </span>
        </div>
      </ContextMenuTrigger>
      {hasOpenedMenu ? (
        <GitHistoryCommitContextMenu item={item} onAction={onHandleCommitAction}>
          <GitGraphCommitActionControls
            item={item}
            controller={actionsController}
            support={commitActionSupport}
            menu
          />
        </GitHistoryCommitContextMenu>
      ) : null}
    </ContextMenu>
  )
})
