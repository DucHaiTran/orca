import { GitGraph } from 'lucide-react'
import { DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { useTranslate } from '@/i18n/use-translate'
import { gitGraphSupport, openGitGraph } from '@/lib/source-control/graph/git-graph-tab'

/** A session menu's Git Graph row for its workspace's branch; nothing for a folder workspace. */
export function OpenGitGraphMenuItem({ worktreeId }: { worktreeId: string }) {
  const t = useTranslate()
  // null: no git repo here; false: the host's Orca predates the graph.
  if (!gitGraphSupport(worktreeId)) {
    return null
  }
  return (
    <DropdownMenuItem onSelect={() => void openGitGraph(worktreeId)}>
      <GitGraph />
      {t('gitGraph.title', 'Git Graph')}
    </DropdownMenuItem>
  )
}
