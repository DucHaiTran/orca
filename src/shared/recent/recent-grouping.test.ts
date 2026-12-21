import { expect, it } from 'vitest'
import { groupRecentByRepo, type RecentRowFacts } from './recent-grouping'

it('files rows from every computer under their repo, newest repo first and the rest last', () => {
  const row = (id: string, at: number, hostId: string, repo: string | null) => ({
    id,
    facts: { hostId, at, isBot: false, repo } satisfies RecentRowFacts
  })
  const groups = groupRecentByRepo(
    [
      row('old-orca', 1, 'pc', 'orca'),
      row('loose', 9, 'pc', null),
      row('web', 5, 'pc', 'web'),
      row('orca-elsewhere', 8, 'nuc', 'Orca')
    ],
    (item) => item.facts
  )
  expect(groups.map((group) => [group.kind, group.items.map((item) => item.id)])).toEqual([
    ['repo', ['orca-elsewhere', 'old-orca']],
    ['repo', ['web']],
    ['other', ['loose']]
  ])
})
