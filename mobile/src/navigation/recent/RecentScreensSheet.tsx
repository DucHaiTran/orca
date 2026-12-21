import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { Pressable, Text, View } from 'react-native'
import { ChevronDown, ChevronRight } from 'lucide-react-native'
import { useRouter } from 'expo-router'
import { BottomDrawer } from '../../components/bottom-drawer/BottomDrawer'
import { SheetHeader } from '../../components/nav-bar/SheetHeader'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { useOpenMobileSession } from '../../session/use-open-mobile-session'
import { botGroupRouteHref } from '../../bots/bot-group-room-host'
import { pressedStyle, spacing, typography } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'
import { isFloatingWorkspaceWorktreeId } from '../../session/floating-workspace'
import { parseWorkspaceKey } from '../../../../src/shared/workspace/identity/workspace-scope'
import type { ExecutionHostId } from '../../../../src/shared/execution-host/execution-host'
import { workspaceRouteHref } from '../workspace-execution-host'
import { useNow } from '../../hooks/use-now'
import {
  RECENT_SCREENS_LIMIT,
  recentScreenKey,
  removeRecentScreen,
  useRecentScreens,
  type RecentScreen
} from './recent-screens'
import { useRecentLiveSessions, type RecentLiveSession } from './recent-live-sessions'
import { RecentScreenRow, type RecentItem } from './RecentScreenRow'
import {
  groupRecentItems,
  groupRecentRepos,
  splitRecentBots,
  type RecentGroup
} from './recent-repos'
import { HostColorDot } from '../../host-descriptors/HostColorMark'
import { useHostColor } from '../../host-descriptors/host-colors'
import { useHostDisplay } from '../../host-descriptors/use-host-display'
import { useHostProfile } from '../../host-catalog/use-host-profile'
import { useRecentRepoLookup } from './use-recent-repo-lookup'
import {
  setRecentScreensView,
  toggleRecentFold,
  useRecentFolds,
  useRecentScreensView
} from './recent-screens-view'
import { MobileSegmentedControl } from '../../components/controls/MobileSegmentedControl'
import type { Translate } from '../../i18n/mobile-i18n'
import { closeRecentScreens, useRecentScreensOpen } from './recent-screens-open'

/** Opens a Recent row where it was: a session pane, a bot group, or a workspace screen. */
function useOpenRecentScreen(): (entry: RecentScreen) => void {
  const router = useRouter()
  const openMobileSession = useOpenMobileSession()
  return useCallback(
    (entry: RecentScreen) => {
      const executionHost = entry.executionHost as ExecutionHostId | undefined
      const host = encodeURIComponent(entry.hostId)
      const target = encodeURIComponent(entry.targetId)
      const name = new URLSearchParams(entry.subtitle ? { name: entry.subtitle } : {}).toString()
      const query = name ? `?${name}` : ''
      switch (entry.kind) {
        case 'agent':
        case 'terminal':
        case 'bot':
        case 'workspace':
          openMobileSession({
            hostId: entry.hostId,
            worktreeId: entry.targetId,
            ...(entry.subtitle ? { name: entry.subtitle } : {}),
            ...(entry.paneKey ? { paneKey: entry.paneKey } : {}),
            ...(executionHost ? { executionHost } : {}),
            standalone: true
          })
          return
        case 'group':
          router.push(botGroupRouteHref(entry.hostId, entry.targetId, executionHost))
          return
        case 'files':
          router.push(workspaceRouteHref(`/h/${host}/files/${target}${query}`, executionHost))
          return
        case 'agentHistory':
          router.push(
            workspaceRouteHref(`/h/${host}/agent-history/${target}${query}`, executionHost)
          )
          return
        case 'gitGraph': {
          const params = new URLSearchParams({
            ...(entry.subtitle ? { name: entry.subtitle } : {}),
            tab: 'graph'
          })
          router.push(
            workspaceRouteHref(
              `/h/${host}/source-control/${target}?${params.toString()}`,
              executionHost
            )
          )
        }
      }
    },
    [openMobileSession, router]
  )
}

/** What this device opened, with the hosts' open sessions merged in, newest first. */
function useRecentItems(): RecentItem[] {
  const entries = useRecentScreens()
  const live = useRecentLiveSessions()
  return useMemo(() => {
    const liveByKey = new Map(
      live.map((session) => [`${session.hostId}\0${session.targetId}\0${session.paneKey}`, session])
    )
    const used = new Set<RecentLiveSession>()
    const recorded = entries.map((entry): RecentItem => {
      const match = entry.paneKey
        ? liveByKey.get(`${entry.hostId}\0${entry.targetId}\0${entry.paneKey}`)
        : undefined
      if (match) {
        used.add(match)
      }
      return { entry, recorded: true, ...(match ? { live: match } : {}) }
    })
    const openOnly = live
      .filter((session) => !used.has(session))
      .map((session): RecentItem => ({
        entry: {
          kind: session.kind,
          title: session.title,
          subtitle: session.workspace,
          hostId: session.hostId,
          targetId: session.targetId,
          paneKey: session.paneKey,
          ...(session.path ? { path: session.path } : {}),
          at: session.at
        },
        recorded: false,
        live: session
      }))
    return [...recorded, ...openOnly]
      .sort((a, b) => b.entry.at - a.entry.at)
      .slice(0, RECENT_SCREENS_LIMIT)
  }, [entries, live])
}

export function RecentScreensSheet({
  visible,
  onClose
}: {
  visible: boolean
  onClose: () => void
}) {
  const t = useMobileTranslation()
  const styles = useThemedStyles(stylesSheet)
  const items = useRecentItems()
  const open = useOpenRecentScreen()
  const [menuKey, setMenuKey] = useState<string | null>(null)
  const [pending, setPending] = useState<RecentScreen | null>(null)
  const nowMs = useNow(30_000, visible)
  const view = useRecentScreensView()
  const folds = useRecentFolds()
  const repoReads = useRecentRepoLookup(items, visible && view !== 'flat')
  const groups = useMemo(() => (repoReads >= 0 ? groupRecentItems(items) : []), [items, repoReads])
  const split = useMemo(() => splitRecentBots(items), [items])
  const repos = useMemo(
    () => (repoReads >= 0 ? groupRecentRepos(split.rest) : []),
    [split.rest, repoReads]
  )
  const openLater = (entry: RecentScreen) => {
    setPending(entry)
    onClose()
  }
  const renderRow = (item: RecentItem) => {
    const key = recentScreenKey(item.entry)
    return (
      <RecentScreenRow
        key={key}
        item={item}
        nowMs={nowMs}
        expanded={menuKey === key}
        onToggleMenu={() => setMenuKey((current) => (current === key ? null : key))}
        onOpen={() => openLater(item.entry)}
        onOpenGraph={
          hasGitGraph(item.entry)
            ? () => openLater({ ...item.entry, kind: 'gitGraph', paneKey: undefined })
            : undefined
        }
        onRemove={() => {
          setMenuKey(null)
          removeRecentScreen(item.entry)
        }}
      />
    )
  }
  return (
    <BottomDrawer
      visible={visible}
      onClose={onClose}
      onAfterClose={() => {
        // Navigate once the sheet is gone, so the next screen is not pushed under it.
        if (pending) {
          setPending(null)
          open(pending)
        }
      }}
    >
      <SheetHeader title={t('recent.title', 'Recent')} />
      {items.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>
            {t('recent.empty', 'Screens you open show up here.')}
          </Text>
        </View>
      ) : (
        <View style={styles.list}>
          <MobileSegmentedControl
            segments={[
              { value: 'bots', label: t('recent.view.bots', 'Bots first') },
              { value: 'computer', label: t('recent.view.grouped', 'By computer') },
              { value: 'flat', label: t('recent.view.flat', 'Timeline') }
            ]}
            selected={view}
            onSelect={setRecentScreensView}
            fill
            onSheet
            style={styles.toggle}
          />
          {view === 'computer'
            ? groups.map((computer) => (
                <View key={computer.hostId}>
                  <RecentComputerHeader hostId={computer.hostId} />
                  {computer.groups.map((group) => (
                    <View key={group.key}>
                      <Text style={styles.groupHeader} numberOfLines={1}>
                        {groupLabel(group, t)}
                      </Text>
                      {group.items.map(renderRow)}
                    </View>
                  ))}
                </View>
              ))
            : view === 'bots'
              ? [
                  split.bots.length > 0 ? (
                    <View key="bots">
                      <Text style={styles.groupHeader} numberOfLines={1}>
                        {t('recent.group.bots', 'Bots')}
                      </Text>
                      {split.bots.map(renderRow)}
                    </View>
                  ) : null,
                  repos.length > 0 ? (
                    <View key="rest">
                      <Text style={styles.groupHeader} numberOfLines={1}>
                        {t('recent.group.rest', 'Sessions and screens')}
                      </Text>
                      {repos.map((group) => (
                        <RecentRepoBranch
                          key={group.key}
                          label={groupLabel(group, t)}
                          count={group.items.length}
                          folded={folds.includes(group.key)}
                          onToggle={() => toggleRecentFold(group.key)}
                        >
                          {group.items.map(renderRow)}
                        </RecentRepoBranch>
                      ))}
                    </View>
                  ) : null
                ]
              : items.map(renderRow)}
        </View>
      )}
    </BottomDrawer>
  )
}

/** The graph reads the workspace's checked-out branch; folders, bots and rooms have none. */
function hasGitGraph(entry: RecentScreen): boolean {
  return (
    entry.kind !== 'bot' &&
    entry.kind !== 'group' &&
    entry.kind !== 'gitGraph' &&
    // A server's Orca may predate the graph.
    !entry.executionHost &&
    !isFloatingWorkspaceWorktreeId(entry.targetId) &&
    parseWorkspaceKey(entry.targetId)?.type !== 'folder'
  )
}

/** One repo of the lower section, folded or with its rows hung off a tree line. */
function RecentRepoBranch({
  label,
  count,
  folded,
  onToggle,
  children
}: {
  label: string
  count: number
  folded: boolean
  onToggle: () => void
  children: ReactNode
}) {
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  const Chevron = folded ? ChevronRight : ChevronDown
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ expanded: !folded }}
        onPress={onToggle}
        style={({ pressed }) => [styles.repoHeader, pressed && pressedStyle]}
      >
        <Chevron size={16} color={colors.textSecondary} strokeWidth={2.2} />
        <Text style={styles.repoName} numberOfLines={1}>
          {label}
        </Text>
        <Text style={styles.repoCount}>{count}</Text>
      </Pressable>
      {folded ? null : <View style={styles.repoRows}>{children}</View>}
    </View>
  )
}

/** A computer's section: its color and the name it was paired under. */
function RecentComputerHeader({ hostId }: { hostId: string }) {
  const styles = useThemedStyles(stylesSheet)
  const name = useHostDisplay(useHostProfile(hostId)).title
  const color = useHostColor(hostId)
  return (
    <View style={styles.computerHeader} accessibilityRole="header">
      <HostColorDot hostId={hostId} size={9} />
      <Text style={[styles.computerName, { color }]} numberOfLines={1}>
        {name || hostId}
      </Text>
    </View>
  )
}

function groupLabel(group: RecentGroup<RecentItem>, t: Translate): string {
  switch (group.kind) {
    case 'repo':
      return group.label
    case 'bots':
      return t('recent.group.bots', 'Bots')
    case 'other':
      return t('recent.group.other', 'Other')
  }
}

const stylesSheet = themedStyleSheet((colors) => ({
  toggle: { marginHorizontal: spacing.sm, marginBottom: spacing.sm },
  computerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingTop: spacing.lg
  },
  computerName: { fontSize: 15, fontWeight: '700', flexShrink: 1 },
  groupHeader: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
    paddingHorizontal: spacing.sm,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs
  },
  repoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 40,
    paddingHorizontal: spacing.sm,
    borderRadius: 8
  },
  repoName: { fontSize: 15, fontWeight: '600', color: colors.textPrimary, flexShrink: 1 },
  repoCount: { fontSize: 13, color: colors.textMuted },
  repoRows: {
    marginLeft: spacing.lg,
    borderLeftWidth: 1,
    borderLeftColor: colors.borderSubtle
  },
  empty: { paddingVertical: spacing.xl, alignItems: 'center' },
  list: { paddingHorizontal: spacing.sm, paddingBottom: spacing.lg },
  emptyText: { color: colors.textSecondary, fontSize: typography.bodySize }
}))

/** The app's one Recent list, mounted at the root once it is first opened. */
export function RecentScreensHost() {
  const open = useRecentScreensOpen()
  const [mounted, setMounted] = useState(false)
  if (open && !mounted) {
    setMounted(true)
  }
  return mounted ? <RecentScreensSheet visible={open} onClose={closeRecentScreens} /> : null
}
