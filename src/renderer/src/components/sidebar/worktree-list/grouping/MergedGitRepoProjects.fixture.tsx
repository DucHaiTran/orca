// Two projects added from one git repo (its main checkout and a worktree of it) shown as one
// section, and the same list with "Merge projects of one repo" off.
import { useRef } from 'react'
import { defineFixture } from '@/component-fixtures/component-fixture'
import type { VirtualizedScrollAnchor } from '@/lib/list-interaction/virtualized-scrolling/useVirtualizedScrollAnchor'
import type { Repo } from '../../../../../../shared/repository/repo-types'
import type { Worktree } from '../../../../../../shared/worktree/types'
import { ConfirmationDialogProvider } from '../../../dismiss/confirmation/confirmation-dialog'
import { WorktreeListGate } from '../listing/WorktreeListGate'
import { worktree } from './worktree-list-groups-test-fixtures'
import { setMergeSameGitRepoProjects } from './sidebar-git-repo-merge'

const project = (id: string, path: string, displayName: string): Repo => ({
  id,
  path,
  displayName,
  badgeColor: '#6366f1',
  addedAt: 0
})

const REPOS = [
  project('weather', '/home/me/src/weather-app', 'weather-app'),
  project('weather-wt', '/home/me/src/weather-app-radar', 'weather-app-radar'),
  project('garden', '/home/me/src/garden-planner', 'garden-planner')
]
const COMMON_DIRS: Record<string, string> = {
  weather: '/home/me/src/weather-app/.git',
  'weather-wt': '/home/me/src/weather-app/.git',
  garden: '/home/me/src/garden-planner/.git'
}

function workspace(repoId: string, path: string, name: string, main = false): Worktree {
  return {
    ...worktree,
    id: `${repoId}::${path}`,
    repoId,
    path,
    branch: `refs/heads/${name}`,
    displayName: name,
    isMainWorktree: main,
    hostId: 'local'
  }
}

const WORKTREES = {
  weather: [
    workspace('weather', '/home/me/src/weather-app', 'main', true),
    workspace('weather', '/home/me/src/weather-app-storm', 'storm-alerts')
  ],
  'weather-wt': [workspace('weather-wt', '/home/me/src/weather-app-radar', 'radar-layer', true)],
  garden: [workspace('garden', '/home/me/src/garden-planner', 'main', true)]
}

function stubRepoIdentity(): void {
  const runtime = window.api.runtime
  const call = runtime.call.bind(runtime)
  Reflect.set(window.api, 'runtime', {
    ...runtime,
    call: async (request: { method: string; params?: { worktree?: string } }) => {
      if (request.method !== 'git.graphQuery') {
        return call(request)
      }
      const repoId = request.params?.worktree?.slice('id:'.length).split('::')[0] ?? ''
      return { ok: true, result: { kind: 'repoIdentity', commonDir: COMMON_DIRS[repoId] ?? null } }
    }
  })
}

function Projects(): React.JSX.Element {
  const offset = useRef(0)
  const anchor = useRef<VirtualizedScrollAnchor>(null)
  return (
    <ConfirmationDialogProvider>
      <div
        data-sidebar-window=""
        className="flex flex-col overflow-hidden bg-worktree-sidebar text-worktree-sidebar-foreground"
        style={{ height: 460 }}
      >
        <WorktreeListGate visible scrollOffsetRef={offset} scrollAnchorRef={anchor} />
      </div>
    </ConfirmationDialogProvider>
  )
}

function scene(merge: boolean) {
  return {
    width: 300,
    store: { groupBy: 'repo' as const, repos: REPOS, worktreesByRepo: WORKTREES },
    setup: () => {
      setMergeSameGitRepoProjects(merge)
      stubRepoIdentity()
    },
    render: () => <Projects />,
    interact: () => new Promise<void>((resolve) => setTimeout(resolve, 300))
  }
}

/** weather-app and weather-app-radar share one repo: one section, led by the main checkout. */
export const merged = defineFixture(scene(true))

/** The option off: every stored project keeps its own section, as before. */
export const separate = defineFixture(scene(false))
