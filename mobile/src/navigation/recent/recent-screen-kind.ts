import {
  Bot,
  Folder,
  FolderGit2,
  GitGraph,
  History,
  LayoutGrid,
  MessagesSquare,
  Sparkles,
  SquareTerminal,
  type LucideIcon
} from 'lucide-react-native'
import type { Translate } from '../../i18n/mobile-i18n'
import type { RecentScreenKind } from './recent-screens'

export const KIND_ICON: Record<RecentScreenKind, LucideIcon> = {
  agent: Sparkles,
  terminal: SquareTerminal,
  bot: Bot,
  workspace: LayoutGrid,
  files: Folder,
  agentHistory: History,
  gitGraph: GitGraph,
  group: MessagesSquare,
  repo: FolderGit2
}

export function kindLabel(kind: RecentScreenKind, t: Translate): string {
  switch (kind) {
    case 'agent':
      return t('recent.kind.agent', 'Agent')
    case 'terminal':
      return t('recent.kind.terminal', 'Terminal')
    case 'bot':
      return t('recent.kind.bot', 'Bot chat')
    case 'workspace':
      return t('recent.kind.workspace', 'Workspace')
    case 'files':
      return t('recent.kind.files', 'Files')
    case 'agentHistory':
      return t('recent.kind.agentHistory', 'Agent history')
    case 'gitGraph':
      return t('recent.kind.gitGraph', 'Git Graph')
    case 'group':
      return t('recent.kind.group', 'Bot group')
    case 'repo':
      return t('recent.kind.repo', 'Repository')
  }
}
