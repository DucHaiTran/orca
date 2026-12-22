/** A chat's saved option picks, as its status summary carries them. */
export type AgentSessionSavedPicks = {
  /** The chat's saved effort, Fast and speed picks, encoded; another device's pick moves them so a
   *  client re-reads options. Absent from older hosts. */
  effort?: string
  fastMode?: string
  serviceTier?: string
  /** Saved next-turn intent; moves clients' option stamps without a turn or model change. */
  interactionMode?: 'default' | 'plan'
  /** The conversation runs in Claude's code mode. */
  codeMode?: true
}
