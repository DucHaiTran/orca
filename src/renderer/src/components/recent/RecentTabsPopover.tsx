import { useMemo, useState, useSyncExternalStore } from 'react'
import {
  Bot,
  ChevronDown,
  ChevronRight,
  FileDiff,
  FileText,
  GitGraph,
  History,
  MessageSquare,
  SquareTerminal,
  Users
} from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger
} from '@/components/ui/context-menu'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useTranslate } from '@/i18n/use-translate'
import { formatUiNarrowRelativeTime } from '@/i18n/relative-time-format'
import { useAppStore } from '@/store'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import { selectExecutionHostDisplayLabel } from '@/runtime/hosts/display/execution-host-display-label'
import { activateWorkspaceTabPaletteResult } from '@/lib/workspace/search/tabs/workspace-tab-palette-activation'
import { gitGraphSupport, openGitGraph } from '@/lib/source-control/graph/git-graph-tab'
import { cn } from '@/lib/class-names'
import { readBots } from '@/lib/bot-catalog'
import { readBotGroups } from '@/lib/bot-group-catalog-snapshot'
import { findBotByWorkspace } from '@/components/bots/bot-workspace'
import { botOfHomeWorkspace } from '../../../../shared/bots/bot-homes'
import {
  groupRecentByComputer,
  groupRecentByRepo,
  splitRecentBots
} from '../../../../shared/recent/recent-grouping'
import type { ExecutionHostId } from '../../../../shared/execution-host/execution-host'
import type { TabContentType } from '../../../../shared/workspace-layout/tab-groups/tab-types'
import {
  buildDesktopRecentItems,
  desktopRecentFacts,
  type DesktopRecentItem
} from './desktop-recent-items'
import { HOST_TONE_TEXT, HostColorDot, hostToneStyle, useHostColorSlot } from './HostColorDot'
import {
  readRecentFolds,
  readRecentView,
  setRecentView,
  subscribeRecentView,
  toggleRecentFold,
  type RecentView
} from './recent-view-store'

const ICONS: Partial<Record<TabContentType, typeof FileText>> = {
  terminal: SquareTerminal,
  'agent-session': MessageSquare,
  editor: FileText,
  diff: FileDiff,
  'git-graph': GitGraph,
  room: Users
}

function ago(at: number): string {
  const minutes = Math.round((Date.now() - at) / 60_000)
  if (minutes < 60) {
    return formatUiNarrowRelativeTime(-Math.max(minutes, 0), 'minute')
  }
  const hours = Math.round(minutes / 60)
  return hours < 48
    ? formatUiNarrowRelativeTime(-hours, 'hour')
    : formatUiNarrowRelativeTime(-Math.round(hours / 24), 'day')
}

function useHostLabel(hostId: ExecutionHostId): string {
  const t = useTranslate()
  return useAppStore((state) => selectExecutionHostDisplayLabel(state, hostId, { t }))
}

function RecentRow({ item, onOpen }: { item: DesktopRecentItem; onOpen: () => void }) {
  const t = useTranslate()
  const hostLabel = useHostLabel(item.hostId)
  const slot = useHostColorSlot(item.hostId)
  const Icon = item.isBot && item.tab.contentType !== 'room' ? Bot : ICONS[item.tab.contentType]
  const place = item.isBot
    ? item.workspace
    : [item.repo, item.workspace].filter(Boolean).join(' · ')
  const row = (
    <button
      type="button"
      onClick={onOpen}
      className="flex w-full min-w-0 items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-accent active:bg-accent/70 focus-visible:bg-accent focus-visible:outline-none"
    >
      {Icon ? <Icon className="size-4 shrink-0 text-muted-foreground" /> : null}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-xs text-foreground">{item.title}</span>
        <span className="flex min-w-0 items-center gap-1 text-2xs text-muted-foreground">
          <HostColorDot hostId={item.hostId} className="size-1.5" />
          <span className={cn('shrink-0', HOST_TONE_TEXT)} style={hostToneStyle(slot)}>
            {hostLabel}
          </span>
          {place ? <span className="truncate">· {place}</span> : null}
        </span>
      </span>
      <span className="shrink-0 text-2xs text-muted-foreground">{ago(item.at)}</span>
    </button>
  )
  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>{row}</ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem onSelect={onOpen}>{t('recent.open', 'Open')}</ContextMenuItem>
        {!item.isBot && gitGraphSupport(item.tab.worktreeId) ? (
          <ContextMenuItem
            onSelect={() => {
              // Its own workspace first, so the graph opens beside the session it belongs to.
              onOpen()
              void openGitGraph(item.tab.worktreeId)
            }}
          >
            {t('recent.openGitGraph', 'Open Git Graph')}
          </ContextMenuItem>
        ) : null}
      </ContextMenuContent>
    </ContextMenu>
  )
}

/** One repo of the lower section, folded or with its rows hung off a tree line. */
function RepoBranch({
  groupKey,
  label,
  count,
  children
}: {
  groupKey: string
  label: string
  count: number
  children: React.ReactNode
}) {
  const folds = useSyncExternalStore(subscribeRecentView, readRecentFolds, readRecentFolds)
  const folded = folds.includes(groupKey)
  const Chevron = folded ? ChevronRight : ChevronDown
  return (
    <div>
      <button
        type="button"
        aria-expanded={!folded}
        onClick={() => toggleRecentFold(groupKey)}
        className="flex w-full min-w-0 items-center gap-1 rounded-md px-2 py-1 text-left text-xs font-medium transition-colors hover:bg-accent active:bg-accent/70 focus-visible:bg-accent focus-visible:outline-none"
      >
        <Chevron className="size-3.5 shrink-0 text-muted-foreground" />
        <span className="truncate">{label}</span>
        <span className="text-2xs text-muted-foreground">{count}</span>
      </button>
      {folded ? null : <div className="ml-3.5 border-l border-border pl-1">{children}</div>}
    </div>
  )
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="px-2 pb-0.5 pt-2 text-2xs font-medium uppercase tracking-wide text-muted-foreground">
      {children}
    </div>
  )
}

function ComputerHeader({ hostId }: { hostId: ExecutionHostId }) {
  const label = useHostLabel(hostId)
  const slot = useHostColorSlot(hostId)
  return (
    <div className="flex items-center gap-1.5 px-2 pt-3 text-xs font-semibold">
      <HostColorDot hostId={hostId} />
      <span className={HOST_TONE_TEXT} style={hostToneStyle(slot)}>
        {label}
      </span>
    </div>
  )
}

function RecentList({ view, onDone }: { view: RecentView; onDone: () => void }) {
  const t = useTranslate()
  const tabs = useAppStoreKey('unifiedTabsByWorktree')
  const repos = useAppStoreKey('repos')
  const worktreesByRepo = useAppStoreKey('worktreesByRepo')
  const items = useMemo(() => {
    void [tabs, repos, worktreesByRepo]
    return buildDesktopRecentItems(
      useAppStore.getState(),
      (worktreeId) =>
        (
          findBotByWorkspace(readBots(), worktreeId) ??
          botOfHomeWorkspace(readBotGroups(), worktreeId)
        )?.name ?? null
    )
  }, [tabs, repos, worktreesByRepo])
  const open = (item: DesktopRecentItem) => {
    activateWorkspaceTabPaletteResult({
      contentType: item.contentType,
      entityId: item.tab.entityId,
      groupId: item.tab.groupId,
      tabId: item.tab.id,
      worktreeId: item.tab.worktreeId,
      ...(item.tab.executionHostId ? { executionHostId: item.tab.executionHostId } : {})
    })
    onDone()
  }
  const rows = (list: readonly DesktopRecentItem[]) =>
    list.map((item) => <RecentRow key={item.key} item={item} onOpen={() => open(item)} />)
  if (items.length === 0) {
    return (
      <p className="px-2 py-6 text-center text-xs text-muted-foreground">
        {t('recent.empty', 'Tabs you open show up here.')}
      </p>
    )
  }
  if (view === 'flat') {
    return <>{rows(items)}</>
  }
  if (view === 'bots') {
    const { bots, rest } = splitRecentBots(items, desktopRecentFacts)
    return (
      <>
        {bots.length ? <SectionLabel>{t('recent.group.bots', 'Bots')}</SectionLabel> : null}
        {rows(bots)}
        {rest.length ? (
          <SectionLabel>{t('recent.group.rest', 'Sessions and screens')}</SectionLabel>
        ) : null}
        {groupRecentByRepo(rest, desktopRecentFacts).map((group) => (
          <RepoBranch
            key={group.key}
            groupKey={group.key}
            label={group.kind === 'repo' ? group.label : t('recent.group.other', 'Other')}
            count={group.items.length}
          >
            {rows(group.items)}
          </RepoBranch>
        ))}
      </>
    )
  }
  return (
    <>
      {groupRecentByComputer(items, desktopRecentFacts).map((computer) => (
        <div key={computer.hostId}>
          <ComputerHeader hostId={computer.hostId as ExecutionHostId} />
          {computer.groups.map((group) => (
            <div key={group.key}>
              <SectionLabel>
                {group.kind === 'bots'
                  ? t('recent.group.bots', 'Bots')
                  : group.kind === 'other'
                    ? t('recent.group.other', 'Other')
                    : group.label}
              </SectionLabel>
              {rows(group.items)}
            </div>
          ))}
        </div>
      ))}
    </>
  )
}

/** Titlebar Recent: every workspace's tabs by last focus, bots first by default. */
export function RecentTabsPopover({ buttonClassName }: { buttonClassName?: string }) {
  const t = useTranslate()
  const [open, setOpen] = useState(false)
  const view = useSyncExternalStore(subscribeRecentView, readRecentView, readRecentView)
  const label = t('recent.title', 'Recent')
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <button className={buttonClassName} aria-label={label}>
              <History size={12} />
            </button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent side="bottom" sideOffset={6}>
          {label}
        </TooltipContent>
      </Tooltip>
      <PopoverContent align="start" className="flex max-h-[70vh] w-96 flex-col gap-2 p-2">
        <ToggleGroup
          type="single"
          value={view}
          onValueChange={(next) => next && setRecentView(next as RecentView)}
          variant="outline"
          size="sm"
          className="h-7 w-full justify-stretch"
        >
          <ToggleGroupItem value="bots" className="h-7 grow basis-0 text-xs">
            {t('recent.view.bots', 'Bots first')}
          </ToggleGroupItem>
          <ToggleGroupItem value="computer" className="h-7 grow basis-0 text-xs">
            {t('recent.view.grouped', 'By computer')}
          </ToggleGroupItem>
          <ToggleGroupItem value="flat" className="h-7 grow basis-0 text-xs">
            {t('recent.view.flat', 'Timeline')}
          </ToggleGroupItem>
        </ToggleGroup>
        <div className="min-h-0 overflow-y-auto scrollbar-sleek">
          {open ? <RecentList view={view} onDone={() => setOpen(false)} /> : null}
        </div>
      </PopoverContent>
    </Popover>
  )
}
