/**
 * Members (projects, list sections) whose worktrees share one git common dir, each mapped to the
 * member the merged group shows first: the one holding the main checkout, else the first listed.
 * Members alone in their repo, or whose repo is unknown, are left out.
 */
export function gitRepoLeads<Member>(
  members: readonly Member[],
  commonDirOf: (member: Member) => string | null | undefined,
  holdsMainCheckout: (member: Member, commonDir: string) => boolean
): Map<Member, Member> {
  const byDir = new Map<string, Member[]>()
  for (const member of members) {
    const dir = commonDirOf(member)
    if (dir) {
      byDir.set(dir, [...(byDir.get(dir) ?? []), member])
    }
  }
  const leads = new Map<Member, Member>()
  for (const [dir, group] of byDir) {
    if (group.length < 2) {
      continue
    }
    const lead = group.find((member) => holdsMainCheckout(member, dir)) ?? group[0]!
    for (const member of group) {
      leads.set(member, lead)
    }
  }
  return leads
}

const trimmed = (path: string): string => path.replace(/[\\/]+$/, '').replace(/\\/g, '/')

/** Whether a checkout at `path` is the one whose `.git` is this common dir. */
export function isMainCheckoutOf(path: string, commonDir: string): boolean {
  return trimmed(commonDir) === `${trimmed(path)}/.git`
}
