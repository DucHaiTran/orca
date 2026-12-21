import { Crosshair, SlidersHorizontal } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useTranslate } from '@/i18n/use-translate'
import { setGitGraphViewOptions, useGitGraphViewOptions } from './git-graph-view-options'

export function GitGraphViewControls({
  canGoHead,
  onGoHead,
  onOpenRemotes
}: {
  canGoHead: boolean
  onGoHead: () => void
  onOpenRemotes: () => void
}) {
  const t = useTranslate()
  const options = useGitGraphViewOptions()
  const headLabel = t('gitGraph.goHead', 'Go to current commit (HEAD)')
  const optionsLabel = t('gitGraph.viewOptions', 'Graph options')
  return (
    <>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={headLabel}
            disabled={!canGoHead}
            onClick={onGoHead}
          >
            <Crosshair className="size-4" />
          </Button>
        </TooltipTrigger>
        <TooltipContent>{headLabel}</TooltipContent>
      </Tooltip>
      <DropdownMenu>
        <Tooltip>
          <TooltipTrigger asChild>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label={optionsLabel}>
                <SlidersHorizontal className="size-4" />
              </Button>
            </DropdownMenuTrigger>
          </TooltipTrigger>
          <TooltipContent>{optionsLabel}</TooltipContent>
        </Tooltip>
        <DropdownMenuContent align="end">
          <DropdownMenuCheckboxItem
            checked={options.showRemotes}
            onCheckedChange={(checked) => setGitGraphViewOptions({ showRemotes: checked })}
          >
            {t('gitGraph.showRemotes', 'Show remote branches')}
          </DropdownMenuCheckboxItem>
          <DropdownMenuCheckboxItem
            checked={options.showWorktrees}
            onCheckedChange={(checked) => setGitGraphViewOptions({ showWorktrees: checked })}
          >
            {t('gitGraph.showWorktrees', 'Show worktrees')}
          </DropdownMenuCheckboxItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={onOpenRemotes}>
            {t('gitGraph.remotes.open', 'Remotes…')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  )
}
