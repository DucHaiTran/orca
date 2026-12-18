import { useCallback, useMemo, useRef, useState } from 'react'
import { FlatList, RefreshControl, useWindowDimensions, View } from 'react-native'
import { ChevronLeft, GitGraph, MoreHorizontal } from 'lucide-react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import type { GitHistoryItemViewModel } from '../../../../src/shared/git/history/git-history-graph'
import type {
  GitHistoryItem,
  GitHistoryItemRef
} from '../../../../src/shared/git/history/git-history-types'
import {
  MobileLoadErrorState,
  MobileOfflineState,
  MobileStateView
} from '../../components/feedback/MobileStateView'
import { TransientToast, useTransientToast } from '../../components/feedback/TransientToast'
import { NavBar } from '../../components/nav-bar/NavBar'
import { NavBarButton } from '../../components/nav-bar/NavBarButton'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { spacing } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { useMobileColorScheme, useMobileColors } from '../../theme/use-mobile-color-scheme'
import type { ConnectionState } from '../../transport/connection/connection-state'
import type { RpcClient } from '../../transport/rpc/rpc-client-contract'
import { formatCommitTime } from '../history/mobile-commit-time'
import { MobileCommitPageHost } from '../history/MobileCommitsScreen'
import type { MobileGitHistoryItem } from '../history/git-history-reply-schema'
import type { MobileDiffFileTarget } from '../panel/use-mobile-source-control-openers'
import { buildMobileGitGraphRows, mobileGitGraphMaxLanes } from './mobile-git-graph-model'
import { useMobileGitGraphSteps } from './use-mobile-git-graph-steps'
import {
  MOBILE_GIT_GRAPH_GEOMETRY,
  MOBILE_GIT_GRAPH_ROW_HEIGHT,
  MobileGitGraphRow
} from './MobileGitGraphRow'
import { useMobileGitGraphActions } from './use-mobile-git-graph-actions'
import { useMobileGitGraphPages } from './use-mobile-git-graph-pages'
import { MobileGitGraphListFooter, MobileGitGraphToolbar } from './MobileGitGraphToolbar'
import { MobileGitGraphBranchPicker } from './MobileGitGraphBranchPicker'
import { gitGraphOptionsMenu, useMobileGitGraphView } from './use-mobile-git-graph-view'

type Props = {
  client: RpcClient | null
  connState: ConnectionState
  hostId: string
  worktreeId: string
  branchName?: string
  /** The workspace's name, for the Recent list. */
  workspaceName?: string
  bottomInset: number
  embedded?: boolean
  onBack: () => void
  openDiffForFile?: (target: MobileDiffFileTarget) => void
  /** Called after a graph action so the hub re-reads status. */
  onChanged?: () => void
}

export function MobileGitGraphScreen(props: Props) {
  const styles = useThemedStyles(stylesSheet)
  return (
    <MobileCommitPageHost
      key={`${props.hostId}\0${props.worktreeId}`}
      client={props.client}
      connState={props.connState}
      worktreeId={props.worktreeId}
      bottomInset={props.bottomInset}
      padTop={!props.embedded}
      openDiffForFile={props.openDiffForFile}
    >
      {(openCommit) =>
        props.embedded ? (
          <GitGraphBody {...props} openCommit={openCommit} />
        ) : (
          <SafeAreaView style={styles.fill} edges={['top']}>
            <GitGraphBody {...props} openCommit={openCommit} />
          </SafeAreaView>
        )
      }
    </MobileCommitPageHost>
  )
}

function GitGraphBody({
  client,
  connState,
  hostId,
  worktreeId,
  branchName,
  workspaceName,
  bottomInset,
  onBack,
  onChanged,
  openCommit
}: Props & { openCommit: (commit: MobileGitHistoryItem) => void }) {
  const t = useMobileTranslation()
  const colors = useMobileColors()
  const scheme = useMobileColorScheme()
  const styles = useThemedStyles(stylesSheet)
  const { width: screenWidth } = useWindowDimensions()
  const { message: toastMessage, showToast } = useTransientToast()
  const listRef = useRef<FlatList<GitHistoryItemViewModel>>(null)
  const [pickerOpen, setPickerOpen] = useState(false)
  const view = useMobileGitGraphView({
    client,
    connState,
    hostId,
    worktreeId,
    title: t('sourceControl.gitGraph.title', 'Git Graph'),
    place: workspaceName || branchName
  })
  const { options, branches, filter, setFilter, refs, reloadBranches } = view
  const {
    pages,
    error,
    setError,
    moreState,
    setMoreState,
    pulling,
    setPulling,
    selectedId,
    setSelectedId,
    nowMs,
    loadMore,
    reveal,
    reloadPages
  } = useMobileGitGraphPages({ client, connState, worktreeId, showToast, t, listRef, refs })
  const connected = client !== null && connState === 'connected'

  const rows = useMemo(
    () => (pages ? buildMobileGitGraphRows(pages, { showRemotes: options.showRemotes }) : []),
    [options.showRemotes, pages]
  )
  const { currentWorktreePath, worktreesByCommit } = view
  const indexById = useMemo(() => {
    const map = new Map<string, number>()
    rows.forEach((row, index) => map.set(row.historyItem.id, index))
    return map
  }, [rows])

  const g = MOBILE_GIT_GRAPH_GEOMETRY
  const maxLanes = mobileGitGraphMaxLanes(screenWidth, g.laneWidth)
  const visibleWidth = g.laneWidth * maxLanes + g.laneWidth / 2
  const columnWidth = useMemo(() => {
    let lanes = 1
    for (const row of rows) {
      lanes = Math.max(lanes, row.inputSwimlanes.length, row.outputSwimlanes.length)
    }
    return Math.min(g.laneWidth * (lanes + 1), visibleWidth + g.laneWidth / 2)
  }, [g.laneWidth, rows, visibleWidth])

  const reload = useCallback(() => {
    reloadPages()
    reloadBranches()
    onChanged?.()
  }, [onChanged])

  const findItem = useCallback(
    (id: string): GitHistoryItem | undefined =>
      rows[indexById.get(id) ?? -1]?.historyItem as GitHistoryItem | undefined,
    [indexById, rows]
  )

  const actions = useMobileGitGraphActions({
    client,
    worktreeId,
    t,
    currentRefId: pages?.currentRef?.id,
    worktreePathOf: (refId) =>
      branches?.branches.find((branch) => branch.id === refId)?.worktreePath,
    toast: showToast,
    reload,
    openCommit: (item) => openCommit(item as MobileGitHistoryItem)
  })
  const { openCommitMenu, openRefMenu } = actions

  const onPressRow = useCallback(
    (id: string) => {
      if (id === selectedId) {
        const item = findItem(id)
        if (item) {
          openCommit(item as MobileGitHistoryItem)
        }
        return
      }
      setSelectedId(id)
    },
    [findItem, openCommit, selectedId]
  )
  const onLongPressRow = useCallback(
    (id: string) => {
      const item = findItem(id)
      if (item) {
        setSelectedId(id)
        openCommitMenu(item)
      }
    },
    [findItem, openCommitMenu]
  )
  const onLongPressRef = useCallback(
    (id: string, ref: GitHistoryItemRef) => {
      const item = findItem(id)
      if (item) {
        setSelectedId(id)
        openRefMenu(item, ref)
      }
    },
    [findItem, openRefMenu]
  )

  const { selectedIndex, flash, goHead, goOlder, goNewer, goForkPoint } = useMobileGitGraphSteps({
    rows,
    indexById,
    selectedId,
    headId: pages?.currentRef?.revision,
    reveal,
    findForkPoint: actions.findForkPoint,
    showToast,
    t
  })

  const renderItem = useCallback(
    ({ item }: { item: GitHistoryItemViewModel }) => {
      const commit = item.historyItem
      const meta = [
        commit.displayId ?? commit.id.slice(0, 7),
        commit.author,
        formatCommitTime(commit.timestamp, nowMs, t)
      ]
        .filter(Boolean)
        .join(' · ')
      return (
        <MobileGitGraphRow
          viewModel={item}
          selected={commit.id === selectedId}
          currentRefId={pages?.currentRef?.id}
          visibleWidth={visibleWidth}
          columnWidth={columnWidth}
          scheme={scheme}
          subtitle={meta}
          onPress={onPressRow}
          onLongPress={onLongPressRow}
          onLongPressRef={onLongPressRef}
          worktrees={worktreesByCommit.get(commit.id)}
          flashToken={flash?.id === commit.id ? flash.token : undefined}
        />
      )
    },
    [
      columnWidth,
      flash,
      worktreesByCommit,
      nowMs,
      onLongPressRef,
      onLongPressRow,
      onPressRow,
      pages?.currentRef?.id,
      scheme,
      selectedId,
      t,
      visibleWidth
    ]
  )

  const header = (
    <NavBar
      leading={
        <NavBarButton
          icon={ChevronLeft}
          onPress={onBack}
          accessibilityLabel={t('sourceControl.commits.back', 'Back to source control')}
        />
      }
      title={t('sourceControl.gitGraph.title', 'Git Graph')}
      subtitle={pages?.currentRef?.name ?? branchName}
      trailing={
        <NavBarButton
          icon={MoreHorizontal}
          onPress={() =>
            actions.showMenu(
              t('sourceControl.gitGraph.title', 'Git Graph'),
              gitGraphOptionsMenu({
                t,
                options,
                canFetch: connected && !actions.busy,
                fetchAll: actions.fetchAll,
                openRemotes: () => void actions.openRemotes()
              })
            )
          }
          accessibilityLabel={t('sourceControl.gitGraph.options', 'Git Graph options')}
        />
      }
    />
  )

  const toolbar = (
    <MobileGitGraphToolbar
      filter={filter}
      commits={pages ? { count: rows.length, more: pages.hasMore } : null}
      onOpenFilter={() => setPickerOpen(true)}
      busy={actions.busy}
      canHead={pages !== null}
      canStep={selectedIndex !== -1}
      canFork={connected}
      onHead={goHead}
      onNewer={goNewer}
      onOlder={goOlder}
      onForkPoint={(older) => void goForkPoint(older)}
    />
  )

  let body
  if (error && !pages) {
    body = (
      <MobileLoadErrorState
        error={error}
        onRetry={() => {
          setError(null)
          reloadPages()
        }}
        bottomInset={bottomInset}
      />
    )
  } else if (!pages && !connected) {
    body = <MobileOfflineState onReconnect={null} bottomInset={bottomInset} />
  } else if (!pages) {
    body = (
      <MobileStateView
        loading
        title={t('sourceControl.gitGraph.loading', 'Loading graph…')}
        bottomInset={bottomInset}
      />
    )
  } else if (rows.length === 0) {
    body = (
      <MobileStateView
        icon={GitGraph}
        title={t('sourceControl.gitHistoryList.noCommits', 'No commits.')}
        bottomInset={bottomInset}
      />
    )
  } else {
    body = (
      <FlatList
        ref={listRef}
        data={rows}
        extraData={selectedId}
        renderItem={renderItem}
        keyExtractor={(row) => row.historyItem.id}
        getItemLayout={(_, index) => ({
          length: MOBILE_GIT_GRAPH_ROW_HEIGHT,
          offset: MOBILE_GIT_GRAPH_ROW_HEIGHT * index,
          index
        })}
        initialNumToRender={20}
        windowSize={11}
        onEndReached={() => {
          if (moreState !== 'error') {
            void loadMore()
          }
        }}
        onEndReachedThreshold={0.6}
        refreshControl={
          <RefreshControl
            refreshing={pulling && connected}
            onRefresh={() => {
              if (connected) {
                setPulling(true)
                reloadPages()
                reloadBranches()
              }
            }}
            tintColor={colors.textSecondary}
            colors={[colors.textSecondary]}
          />
        }
        ListFooterComponent={
          <MobileGitGraphListFooter
            state={moreState}
            onRetry={() => {
              setMoreState('idle')
              void loadMore()
            }}
          />
        }
        contentContainerStyle={{ paddingBottom: spacing.lg + bottomInset }}
      />
    )
  }

  return (
    <View style={styles.screen}>
      {header}
      {toolbar}
      {body}
      {actions.dialogs}
      <MobileGitGraphBranchPicker
        visible={pickerOpen}
        branches={branches}
        currentRefId={pages?.currentRef?.id}
        currentWorktreePath={currentWorktreePath}
        filter={filter}
        showRemotes={options.showRemotes}
        showWorktrees={options.showWorktrees}
        onSelect={setFilter}
        onClose={() => setPickerOpen(false)}
      />
      <TransientToast message={toastMessage} bottomInset={bottomInset} />
    </View>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  fill: { flex: 1, backgroundColor: colors.bgBase },
  screen: { flex: 1, backgroundColor: colors.bgBase }
}))
