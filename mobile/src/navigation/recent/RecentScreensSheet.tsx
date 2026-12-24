import { useEffect, useMemo, useState } from 'react'
import { Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { BottomDrawer } from '../../components/bottom-drawer/BottomDrawer'
import { SheetHeader } from '../../components/nav-bar/SheetHeader'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { spacing, typography } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { useNow } from '../../hooks/use-now'
import {
  clearRecentScreens,
  recentScreenKey,
  removeRecentRepo,
  removeRecentScreen
} from './recent-screens'
import { useRecentItems } from './use-recent-items'
import { RecentScreenRow, type RecentItem } from './RecentScreenRow'
import {
  groupRecentItems,
  groupRecentRepos,
  recentBotHomeName,
  splitRecentBots,
  type RecentComputer,
  type RecentGroup
} from './recent-repos'
import { requestHostCheck, useOfflineHosts } from './host-offline-status'
import { RecentHostOfflineLine } from './RecentHostOfflineLine'
import {
  busiestAgentState,
  recentAgentClosed,
  recentRowAgent,
  useRecentAgentReads
} from './use-recent-agent-reads'
import { useRecentRepoLookup } from './use-recent-repo-lookup'
import {
  recentComputerFoldKey,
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
import { hasGitGraph } from './recent-git-graph'
import { RecentQuickButtons } from './RecentQuickButtons'
import { RecentRepoHeader } from './RecentRepoHeader'
import { RecentComputerHeader } from './RecentComputerHeader'
import { recentAfterClose, type RecentPending } from './recent-pending'
import { recentRepoTarget, type RecentRepoTarget } from './recent-repo-target'
import { useSessionMenuActions } from '../../session/menu/use-session-menu-actions'
import { recentSessionMayBeOpen, sessionTargetOf } from './recent-session-target'
import { agentDotState } from '../../worktree/agent-lineage/agent-row-display'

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
  const [pending, setPending] = useState<RecentPending | null>(null)
  const [confirmClear, setConfirmClear] = useState(false)
  const router = useRouter()
  const nowMs = useNow(30_000, visible)
  const offlineHosts = useOfflineHosts()
  const agentReads = useRecentAgentReads(visible)
  useEffect(() => {
    if (visible) {
      requestHostCheck()
    }
  }, [visible])
  const view = useRecentScreensView()
  const folds = useRecentFolds()
  const repoReads = useRecentRepoLookup(items, visible && view !== 'flat')
  const groups = useMemo(() => (repoReads >= 0 ? groupRecentItems(items) : []), [items, repoReads])
  const split = useMemo(() => splitRecentBots(items), [items])
  const repos = useMemo(
    () => (repoReads >= 0 ? groupRecentRepos(split.rest) : []),
    [split.rest, repoReads]
  )
  const openLater = (entry: RecentPending) => {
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
    const agent = recentRowAgent(agentReads, item.entry, nowMs)
    const target = sessionTargetOf(item)
    const closable =
      target !== undefined &&
      !(target.hostId in offlineHosts) &&
      sessionMenu.reaches(target.hostId) &&
      recentSessionMayBeOpen(item, recentAgentClosed(agentReads, item.entry))
    return (
      <RecentScreenRow
        key={key}
        item={item}
        agent={agent}
        offline={item.entry.hostId in offlineHosts}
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
        sessionTarget={target}
        onSwipeClose={
          closable
            ? (computer) => {
                setMenuKey(null)
                const known = agent ?? item.live?.agent
                const bot = recentBotHomeName(target.hostId, target.worktreeId)
                sessionMenu.askClose(target, {
                  computer,
                  ...(bot ? { bot } : {}),
                  ...(known ? { state: agentDotState(known, nowMs) } : {})
                })
              }
            : undefined
        }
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
        hostIds={[...new Set(group.items.map((item) => item.entry.hostId))]}
        offline={target !== null && target.hostId in offlineHosts}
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
  const offlineLine = (hostId: string, named: boolean) => {
    const offline = offlineHosts[hostId]
    return offline ? (
      <RecentHostOfflineLine key={hostId} hostId={hostId} since={offline.since} named={named} />
    ) : null
  }
  const renderComputer = ({ hostId, groups: rows }: RecentComputer<RecentItem>) => {
    const foldKey = recentComputerFoldKey(hostId)
    const folded = folds.includes(foldKey)
    const shown = rows.flatMap((group) => group.items).filter((item) => item.entry.kind !== 'repo')
    return (
      <View key={hostId}>
        <RecentComputerHeader
          hostId={hostId}
          folded={folded}
          count={shown.length}
          // Offline, its rows show no status either.
          busiest={
            folded && !(hostId in offlineHosts)
              ? busiestAgentState(
                  shown.map((item) => recentRowAgent(agentReads, item.entry, nowMs)),
                  nowMs
                )
              : undefined
          }
          onOpen={() => openLater({ computer: hostId })}
          onToggle={() => toggleRecentFold(foldKey)}
        />
        {offlineLine(hostId, false)}
        {folded
          ? null
          : rows.map((group) =>
              group.kind === 'repo' ? (
                renderRepo(group, hostId)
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
        if (!pending) {
          return
        }
        setPending(null)
        const next = recentAfterClose(pending)
        if (next.kind === 'home') {
          // Home is the root: every screen above it closes, as a home button does.
          router.dismissTo('/')
          requestHomeTab(next.tab)
        } else if (next.kind === 'host') {
          router.push(next.href)
        } else {
          open(next.screen)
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
                ? null
                : [...new Set(items.map((item) => item.entry.hostId))].map((hostId) =>
                    offlineLine(hostId, true)
                  )}
              {view === 'computer'
                ? groups.map(renderComputer)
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
