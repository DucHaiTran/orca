import type { Section } from '../../worktree/workspace-list/workspace-list-types'
import { gitRepoLeads } from '../../../../src/shared/repository/git-repo-groups/git-repo-leads'

/** The common git dir of a section's rows; a section whose rows disagree is left alone. */
function sectionRepoKey(
  section: Section,
  commonDirOf: (worktreeId: string) => string | null | undefined
): string | null {
  if (!section.repo || section.isProjectGroup || section.data.length === 0) {
    return null
  }
  let key: string | null = null
  for (const { row, view } of section.data) {
    if (view.botFacts || view.botGroupFacts || view.botChat || view.botWorkspace) {
      return null
    }
    const dir = commonDirOf(row.worktreeId)
    if (!dir || (key !== null && key !== dir)) {
      return null
    }
    key = dir
  }
  return key
}

/**
 * Projects whose worktrees share one git repo (a worktree added as its own project, a bot's
 * worker) list as one project, under the section that holds the main worktree.
 */
export function groupSectionsByGitRepo(
  sections: readonly Section[],
  commonDirOf: (worktreeId: string) => string | null | undefined
): Section[] {
  const keys = sections.map((section) => sectionRepoKey(section, commonDirOf))
  const leads = gitRepoLeads(
    sections.map((_, index) => index),
    (index) => keys[index],
    (index) => sections[index]!.data.some(({ row }) => row.isMainWorktree)
  )
  if (leads.size === 0) {
    return [...sections]
  }
  const out: Section[] = []
  sections.forEach((section, index) => {
    const lead = leads.get(index)
    if (lead === undefined) {
      out.push(section)
      return
    }
    if (index !== lead) {
      return
    }
    const merged = [
      lead,
      ...[...leads].flatMap(([member, of]) => (of === lead && member !== lead ? [member] : []))
    ].map((member) => sections[member]!)
    out.push({
      ...section,
      count: merged.reduce((sum, part) => sum + (part.count ?? part.data.length), 0),
      data: merged.flatMap((part) => part.data)
    })
  })
  return out
}
