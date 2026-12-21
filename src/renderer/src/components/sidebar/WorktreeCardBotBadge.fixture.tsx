import { defineFixture } from '../../component-fixtures/component-fixture'
import type { Worktree } from '../../../../shared/worktree/types'
import WorktreeCard from './workspace-card/surface/WorktreeCard'
import * as agentExpansion from './workspace-card/activity/worktree-card-agents-expansion-state'
import {
  FIXTURE_REPO,
  makeWorktree,
  seedWorkspaces,
  type WorkspaceSeed
} from './worktree-card-slot-fixture-seeds'

const SEEDS: WorkspaceSeed[] = [
  {
    id: 'wt-bot',
    name: 'triage-flaky-ci-for-release',
    agents: [
      {
        agentType: 'claude',
        state: 'working',
        minutesAgo: 3,
        codeMode: true,
        toolName: 'Read',
        toolInput: 'ci.yml'
      }
    ]
  },
  {
    id: 'wt-mine',
    name: 'tidy-settings-copy',
    agents: [{ agentType: 'claude', state: 'done', minutesAgo: 20, message: 'Copy tidied' }]
  }
]

const now = Date.now()
const worktrees: Worktree[] = SEEDS.map((seed) => {
  const worktree = makeWorktree(seed, now)
  return seed.id === 'wt-bot'
    ? { ...worktree, botOwner: { installationId: 'fixture', botId: 'release-bot', how: 'created' } }
    : worktree
})

/** A bot's workspace wears the bot mark; a Claude chat in code mode wears the braces badge. */
export const botAndCodeMode = defineFixture({
  width: 320,
  setup: () => {
    seedWorkspaces(SEEDS, now)
    for (const seed of SEEDS) {
      agentExpansion.seedWorktreeAgentExpansionStateForTests(seed.id, {
        expandedLineageParents: new Set<string>(),
        expandedIdleChildGroups: new Set<string>(),
        compactRootListExpanded: true
      })
    }
  },
  render: () => (
    <div className="flex flex-col gap-0.5 bg-worktree-sidebar py-1.5 text-worktree-sidebar-foreground">
      {worktrees.map((worktree) => (
        <div key={worktree.id} className="relative" data-worktree-id={worktree.id}>
          <WorktreeCard
            worktree={worktree}
            repo={FIXTURE_REPO}
            isActive={false}
            contentIndent={20}
            flushSurface
            nativeDragEnabled={false}
          />
        </div>
      ))}
    </div>
  )
})
