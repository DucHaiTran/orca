import { useCallback, useMemo, useRef } from 'react'
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  Text,
  useWindowDimensions,
  View
} from 'react-native'
import { ChevronLeft, GitGraph, Server } from 'lucide-react-native'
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
import { pressedStyle, spacing, typography } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { useMobileColorScheme, useMobileColors } from '../../theme/use-mobile-color-scheme'
import type { ConnectionState } from '../../transport/connection/connection-state'
import type { RpcClient } from '../../transport/rpc/rpc-client-contract'
import { formatCommitTime } from '../history/mobile-commit-time'
import { MobileCommitPageHost } from '../history/MobileCommitsScreen'
import type { MobileGitHistoryItem } from '../history/git-history-reply-schema'
import type { MobileDiffFileTarget } from '../panel/use-mobile-source-control-openers'
import {
  buildMobileGitGraphRows,
  mobileGitGraphMaxLanes,
  nextCommitOnBranch,
  previousCommitOnBranch
} from './mobile-git-graph-model'
import {
  MOBILE_GIT_GRAPH_GEOMETRY,
  MOBILE_GIT_GRAPH_ROW_HEIGHT,
  MobileGitGraphRow
} from './MobileGitGraphRow'
import { useMobileGitGraphActions } from './use-mobile-git-graph-actions'
import { useMobileGitGraphPages } from './use-mobile-git-graph-pages'
import { MobileGitGraphToolbar } from './MobileGitGraphToolbar'

type Props = {
  client: RpcClient | null
  connState: ConnectionState
  hostId: string
  worktreeId: string
  branchName?: string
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
  worktreeId,
  branchName,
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
  } = useMobileGitGraphPages({ client, connState, worktreeId, showToast, t, listRef })
  const forkCursor = useRef<string | null>(null)
  const connected = client !== null && connState === 'connected'

  const rows = useMemo(() => (pages ? buildMobileGitGraphRows(pages) : []), [pages])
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

  const selectedIndex = selectedId ? (indexById.get(selectedId) ?? -1) : -1
  const goHead = () => void reveal(pages?.currentRef?.revision ?? rows[0]?.historyItem.id)
  const goOlder = () => {
    const parent = previousCommitOnBranch(rows, selectedIndex)
    if (!parent) {
      showToast(t('sourceControl.gitGraph.noOlder', 'No older commit on this branch.'))
      return
    }
    void reveal(parent)
  }
  const goNewer = () => {
    const index = nextCommitOnBranch(rows, selectedIndex)
    if (index === -1) {
      showToast(t('sourceControl.gitGraph.noNewer', 'No newer commit on this branch.'))
      return
    }
    void reveal(rows[index]!.historyItem.id)
  }
  const goForkPoint = async (older: boolean) => {
    const after =
      forkCursor.current && forkCursor.current === selectedId ? forkCursor.current : null
    const commitId = await actions.findForkPoint(after, older)
    if (commitId === undefined) {
      return
    }
    if (commitId === null) {
      showToast(t('sourceControl.gitGraph.noForkPoint', 'This branch has no fork point.'))
      return
    }
    if (await reveal(commitId)) {
      forkCursor.current = commitId
    }
  }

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
        />
      )
    },
    [
      columnWidth,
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
          icon={Server}
          onPress={() => void actions.openRemotes()}
          disabled={!connected || actions.busy}
          accessibilityLabel={t('sourceControl.gitGraph.remotes', 'Remotes')}
        />
      }
    />
  )

  const toolbar = (
    <MobileGitGraphToolbar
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
              }
            }}
            tintColor={colors.textSecondary}
            colors={[colors.textSecondary]}
          />
        }
        ListFooterComponent={
          moreState === 'loading' ? (
            <ActivityIndicator style={styles.footer} size="small" color={colors.textSecondary} />
          ) : moreState === 'error' ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setMoreState('idle')
                void loadMore()
              }}
              style={({ pressed }) => [styles.footer, pressed && pressedStyle]}
            >
              <Text style={styles.footerText}>
                {t('sourceControl.commits.loadMoreFailed', 'Retry loading commits')}
              </Text>
            </Pressable>
          ) : undefined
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
      <TransientToast message={toastMessage} bottomInset={bottomInset} />
    </View>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  fill: { flex: 1, backgroundColor: colors.bgBase },
  screen: { flex: 1, backgroundColor: colors.bgBase },
  footer: { paddingVertical: spacing.lg, alignItems: 'center' },
  footerText: { color: colors.textSecondary, fontSize: typography.metaSize }
}))
