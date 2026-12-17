// The phone's Git Graph: commit actions plus the graph's reset/merge/rebase/tag/remote ops, on the workspace's host.
export const MOBILE_GIT_GRAPH_RPC_METHODS = [
  'git.cherryPick',
  'git.createBranch',
  'git.graphOperation',
  'git.graphQuery',
  'git.revert'
] as const
