import { useMemo, useState } from 'react'
import { Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { BottomDrawer } from '../../components/bottom-drawer/BottomDrawer'
import { SheetHeader } from '../../components/nav-bar/SheetHeader'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { spacing, typography } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { isFloatingWorkspaceWorktreeId } from '../../session/floating-workspace'
import { parseWorkspaceKey } from '../../../../src/shared/workspace/identity/workspace-scope'
import { useNow } from '../../hooks/use-now'
import {
  RECENT_SCREENS_LIMIT,
  clearRecentScreens,
  recentScreenKey,
  removeRecentRepo,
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
import { useOpenRecentScreen } from './use-open-recent-screen'
import { ConfirmContent } from '../../components/sheets/ConfirmModal'
import { requestHomeTab } from '../../home/home-tab-request'
import { RecentQuickButtons, type RecentJump } from './RecentQuickButtons'
import { RecentRepoHeader } from './RecentRepoHeader'
import { recentRepoTarget, type RecentRepoTarget } from './recent-repo-target'
import { useSessionMenuActions } from '../../session/menu/use-session-menu-actions'
import { sessionTargetOf } from './recent-session-target'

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
          ...(session.botOwnerId ? { botOwnerId: session.botOwnerId } : {}),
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
  const [pending, setPending] = useState<RecentScreen | RecentJump | null>(null)
  const [confirmClear, setConfirmClear] = useState(false)
  const router = useRouter()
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
  const openLater = (entry: RecentScreen | RecentJump) => {
    setPending(entry)
    onClose()
  }
  const sessionMenu = useSessionMenuActions()
  const hasRecorded = items.some((item) => item.recorded)
  const renderRow = (item: RecentItem) => {
    if (item.entry.kind === 'repo') {
      return null
    }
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
        sessionTarget={sessionTargetOf(item)}
        sessionItems={(target, ownerName) =>
          sessionMenu.itemsFor(target, ownerName).map((menuItem) => ({
            ...menuItem,
            onPress: () => {
              setMenuKey(null)
              menuItem.onPress()
            }
          }))
        }
      />
    )
  }
  const renderRepo = (
    group: RecentGroup<RecentItem>,
    hostId: string | null,
    fold?: { folded: boolean; onToggle: () => void }
  ) => {
    const key = `repo\0${hostId ?? ''}\0${group.key}`
    const target = recentRepoTarget(
      group.label,
      group.items.map((item) => item.entry)
    )
    const openRepo = (kind: 'gitGraph' | 'agentHistory', at: RecentRepoTarget) =>
      openLater({
        kind,
        title: at.repo,
        subtitle: at.repo,
        hostId: at.hostId,
        targetId: at.worktreeId,
        ...(at.executionHost ? { executionHost: at.executionHost } : {}),
        at: Date.now()
      })
    return (
      <RecentRepoHeader
        key={group.key}
        label={groupLabel(group, t)}
        count={group.items.filter((item) => item.entry.kind !== 'repo').length}
        {...(fold ? { folded: fold.folded, onToggle: fold.onToggle } : {})}
        expanded={menuKey === key}
        onToggleMenu={() => setMenuKey((current) => (current === key ? null : key))}
        target={target}
        onOpenGraph={() => target && openRepo('gitGraph', target)}
        onOpenHistory={() => target && openRepo('agentHistory', target)}
        onRemove={() => {
          setMenuKey(null)
          removeRecentRepo(hostId, group.label)
        }}
      >
        {fold ? (
          <View style={styles.repoRows}>{group.items.map(renderRow)}</View>
        ) : (
          group.items.map(renderRow)
        )}
      </RecentRepoHeader>
    )
  }
  return (
    <BottomDrawer
      visible={visible}
      onClose={onClose}
      onAfterClose={() => {
        setConfirmClear(false)
        sessionMenu.confirm?.onCancel()
        // Navigate once the sheet is gone, so the next screen is not pushed under it.
        if (typeof pending === 'string') {
          setPending(null)
          // Home is the root: every screen above it closes, as a home button does.
          router.dismissTo('/')
          requestHomeTab(pending)
        } else if (pending) {
          setPending(null)
          open(pending)
        }
      }}
      scrollResetKey={
        confirmClear ? 'confirm' : sessionMenu.confirm ? sessionMenu.confirm.title : null
      }
    >
      {sessionMenu.confirm ? (
        <ConfirmContent {...sessionMenu.confirm} />
      ) : confirmClear ? (
        <ConfirmContent
          title={t('recent.clearTitle', 'Clear Recent?')}
          message={t(
            'recent.clearMessage',
            'Forgets the screens this phone opened. Sessions still open on your computers stay listed.'
          )}
          confirmLabel={t('recent.clear', 'Clear')}
          destructive
          onCancel={() => setConfirmClear(false)}
          onConfirm={() => {
            setConfirmClear(false)
            clearRecentScreens()
          }}
        />
      ) : (
        <>
          <SheetHeader title={t('recent.title', 'Recent')} />
          <RecentQuickButtons
            onJump={openLater}
            onClear={hasRecorded ? () => setConfirmClear(true) : undefined}
          />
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
                      {computer.groups.map((group) =>
                        group.kind === 'repo' ? (
                          renderRepo(group, computer.hostId)
                        ) : (
                          <View key={group.key}>
                            <Text style={styles.groupHeader} numberOfLines={1}>
                              {groupLabel(group, t)}
                            </Text>
                            {group.items.map(renderRow)}
                          </View>
                        )
                      )}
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
                          {repos.map((group) =>
                            group.kind === 'repo' ? (
                              renderRepo(group, null, {
                                folded: folds.includes(group.key),
                                onToggle: () => toggleRecentFold(group.key)
                              })
                            ) : (
                              <View key={group.key}>
                                <Text style={styles.groupHeader} numberOfLines={1}>
                                  {groupLabel(group, t)}
                                </Text>
                                {group.items.map(renderRow)}
                              </View>
                            )
                          )}
                        </View>
                      ) : null
                    ]
                  : items.filter((item) => item.entry.kind !== 'repo').map(renderRow)}
            </View>
          )}
        </>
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
