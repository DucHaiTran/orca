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
  type RecentScreen
} from './recent-screens'
import { useRecentItems } from './use-recent-items'
import { RecentScreenRow, type RecentItem } from './RecentScreenRow'
import { recentBotHomeName, type RecentComputer, type RecentGroup } from './recent-repos'
import { recentGroupLabel, RecentRows } from './RecentRows'
import { RecentHostReads } from './RecentHostReads'
import { recentHostsToRead } from './recent-hosts-to-read'
import { recentRowStatus } from './recent-row-status'
import { arrangeRecentPins, recentRepoEntries } from './recent-pin-arrange'
import { recentPinKey, useRecentPins } from './recent-pins'
import { useRecentRowChanges } from './use-recent-row-changes'
import { useAskForStatuses } from './use-ask-for-statuses'
import { ToastHost } from '../../ui/components/Toast'
import { requestHostCheck, useOfflineHosts } from './host-offline-status'
import { RecentHostOfflineLine } from './RecentHostOfflineLine'
import {
  busiestAgentState,
  recentAgentClosed,
  recentRowTurn,
  recentTargetGone,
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

export function RecentScreensSheet({
  visible,
  onClose
}: {
  visible: boolean
  onClose: () => void
}) {
  const t = useMobileTranslation()
  const styles = useThemedStyles(stylesSheet)
  const pins = useRecentPins()
  const items = useRecentItems(pins)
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
  // `repoReads` counts the lists that named repos since, which the grouping below reads.
  const { pinned, rest } = useMemo(
    () => (repoReads >= 0 ? arrangeRecentPins(items, pins) : { pinned: [], rest: [] }),
    [items, pins, repoReads]
  )
  const reads = useMemo(
    () => recentHostsToRead([...items.map((item) => item.entry), ...pins]),
    [items, pins]
  )
  const shownHosts = reads.hostIds
  useAskForStatuses(visible)
  const openLater = (entry: RecentPending) => {
    setPending(entry)
    onClose()
  }
  const sessionMenu = useSessionMenuActions()
  const hasRecorded = items.some((item) => item.recorded)
  const pinKeys = new Set(pins.map(recentPinKey))
  const { togglePin, removeWithUndo } = useRecentRowChanges(() => setMenuKey(null))
  const renderRow = (item: RecentItem) => {
    if (item.entry.kind === 'repo') {
      return null
    }
    const key = recentScreenKey(item.entry)
    const status = recentRowStatus(agentReads, item.entry, nowMs)
    const isPinned = pinKeys.has(recentPinKey(item.entry))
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
        status={status}
        turn={recentRowTurn(agentReads, item.entry)}
        pinned={isPinned}
        gone={isPinned && (item.entry.deleted ?? recentTargetGone(agentReads, item.entry))}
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
        onRemove={() => removeWithUndo(item)}
        onTogglePin={() => togglePin([item.entry], isPinned)}
        sessionTarget={target}
        onSwipeClose={
          closable
            ? (computer) => {
                setMenuKey(null)
                const bot = recentBotHomeName(target.hostId, target.worktreeId)
                sessionMenu.askClose(target, {
                  computer,
                  ...(bot ? { bot } : {}),
                  ...(status.state ? { state: status.state } : {})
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
    fold?: { folded: boolean; onToggle: () => void; pin?: RecentScreen }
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
        label={recentGroupLabel(group, t)}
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
        pinned={fold?.pin !== undefined}
        gone={fold?.pin !== undefined && recentTargetGone(agentReads, fold.pin)}
        onTogglePin={() =>
          fold?.pin ? togglePin([fold.pin], true) : togglePin(recentRepoEntries(group), false)
        }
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
                  shown.map((item) => recentRowStatus(agentReads, item.entry, nowMs).state)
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
                    {recentGroupLabel(group, t)}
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
      footer={
        // No height of its own: a message lies over the list's end and moves nothing.
        <View style={styles.toasts}>
          <ToastHost />
        </View>
      }
      scrollResetKey={
        confirmClear ? 'confirm' : sessionMenu.confirm ? sessionMenu.confirm.title : null
      }
    >
      <RecentHostReads {...reads} />
      {sessionMenu.confirm ? (
        <ConfirmContent {...sessionMenu.confirm} />
      ) : confirmClear ? (
        <ConfirmContent
          title={t('recent.clearTitle', 'Clear Recent?')}
          message={[
            t(
              'recent.clearMessage',
              'Forgets the screens this phone opened. Sessions still open on your computers stay listed.'
            ),
            ...(pins.length > 0 ? [t('recent.clearKeepsPins', 'Pinned rows are kept.')] : [])
          ].join(' ')}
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
          {items.length === 0 && pins.length === 0 ? (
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
              {view === 'computer' ? null : shownHosts.map((hostId) => offlineLine(hostId, true))}
              {pinned.length > 0 ? (
                <View>
                  <Text style={styles.groupHeader} numberOfLines={1}>
                    {t('recent.group.pinned', 'Pinned')}
                  </Text>
                  {pinned.map(({ key, item, repo }) =>
                    repo ? (
                      <View key={key}>
                        {renderRepo(repo, item.entry.hostId, {
                          folded: folds.includes(repo.key),
                          onToggle: () => toggleRecentFold(repo.key),
                          pin: item.entry
                        })}
                      </View>
                    ) : (
                      renderRow(item)
                    )
                  )}
                </View>
              ) : null}
              <RecentRows
                view={view}
                items={rest}
                repoReads={repoReads}
                folds={folds}
                renderRow={renderRow}
                renderRepo={renderRepo}
                renderComputer={renderComputer}
              />
            </View>
          )}
        </>
      )}
    </BottomDrawer>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  toasts: { height: 0 },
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
