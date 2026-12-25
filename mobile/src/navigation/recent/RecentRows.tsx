import { useMemo, type ReactNode } from 'react'
import { Text, View } from 'react-native'
import type { Translate } from '../../i18n/mobile-i18n'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { spacing, typography } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import type { RecentItem } from './RecentScreenRow'
import type { RecentScreensView } from './recent-screens-view'
import { toggleRecentFold } from './recent-screens-view'
import {
  groupRecentItems,
  groupRecentRepos,
  splitRecentBots,
  type RecentComputer,
  type RecentGroup
} from './recent-repos'

/** The rows below the pinned ones, as the chosen tab orders them. */
export function RecentRows({
  view,
  items,
  repoReads,
  folds,
  renderRow,
  renderRepo,
  renderComputer
}: {
  view: RecentScreensView
  items: readonly RecentItem[]
  /** Counts the lists that named repos since, which the grouping reads. */
  repoReads: number
  folds: readonly string[]
  renderRow: (item: RecentItem) => ReactNode
  renderRepo: (
    group: RecentGroup<RecentItem>,
    hostId: string | null,
    fold: { folded: boolean; onToggle: () => void }
  ) => ReactNode
  renderComputer: (computer: RecentComputer<RecentItem>) => ReactNode
}) {
  const t = useMobileTranslation()
  const styles = useThemedStyles(stylesSheet)
  const { computers, bots, repos } = useMemo(() => {
    const split = splitRecentBots(items)
    return {
      computers: repoReads >= 0 ? groupRecentItems(items) : [],
      bots: split.bots,
      repos: groupRecentRepos(split.rest)
    }
  }, [items, repoReads])
  if (view === 'computer') {
    return computers.map(renderComputer)
  }
  if (view === 'flat') {
    return items.filter((item) => item.entry.kind !== 'repo').map(renderRow)
  }
  const header = (label: string) => (
    <Text style={styles.groupHeader} numberOfLines={1}>
      {label}
    </Text>
  )
  return (
    <>
      {bots.length > 0 ? (
        <View>
          {header(t('recent.group.bots', 'Bots'))}
          {bots.map(renderRow)}
        </View>
      ) : null}
      {repos.length > 0 ? (
        <View>
          {header(t('recent.group.rest', 'Sessions and screens'))}
          {repos.map((group) =>
            group.kind === 'repo' ? (
              renderRepo(group, null, {
                folded: folds.includes(group.key),
                onToggle: () => toggleRecentFold(group.key)
              })
            ) : (
              <View key={group.key}>
                {header(recentGroupLabel(group, t))}
                {group.items.map(renderRow)}
              </View>
            )
          )}
        </View>
      ) : null}
    </>
  )
}

export function RecentEmpty() {
  const t = useMobileTranslation()
  const styles = useThemedStyles(stylesSheet)
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyText}>{t('recent.empty', 'Screens you open show up here.')}</Text>
    </View>
  )
}

export function recentGroupLabel(group: RecentGroup<RecentItem>, t: Translate): string {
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
  empty: { paddingVertical: spacing.xl, alignItems: 'center' },
  emptyText: { color: colors.textSecondary, fontSize: typography.bodySize },
  groupHeader: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
    paddingHorizontal: spacing.sm,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs
  }
}))
