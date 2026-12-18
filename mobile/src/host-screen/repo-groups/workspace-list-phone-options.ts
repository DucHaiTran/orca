import { useSyncExternalStore } from 'react'
import {
  persistMirrored,
  readMirroredKeyOrStore,
  subscribeMirroredKey
} from '../../storage/mirrored-storage-keys'

// Per device, beside the host's shared view: the desktop has no such grouping to follow.
export const WORKSPACE_LIST_PHONE_OPTIONS_KEY = 'orca:workspaceListPhoneOptions'

export type WorkspaceListPhoneOptions = { groupByGitRepo: boolean }

const DEFAULTS: WorkspaceListPhoneOptions = { groupByGitRepo: true }

function parse(raw: string | null): WorkspaceListPhoneOptions {
  try {
    const value = raw ? (JSON.parse(raw) as Record<string, unknown>) : {}
    return {
      groupByGitRepo:
        typeof value.groupByGitRepo === 'boolean' ? value.groupByGitRepo : DEFAULTS.groupByGitRepo
    }
  } catch {
    return DEFAULTS
  }
}

let options = DEFAULTS
let revision = 0
let loading: Promise<void> | null = null
const listeners = new Set<() => void>()

function publish(next: WorkspaceListPhoneOptions): void {
  if (next.groupByGitRepo === options.groupByGitRepo) {
    return
  }
  options = next
  for (const listener of listeners) {
    listener()
  }
}

subscribeMirroredKey(WORKSPACE_LIST_PHONE_OPTIONS_KEY, (raw) => publish(parse(raw)))

function subscribe(listener: () => void): () => void {
  const loadRevision = revision
  loading ??= readMirroredKeyOrStore(WORKSPACE_LIST_PHONE_OPTIONS_KEY)
    .then((raw) => {
      // A choice made while reading is newer than what storage held.
      if (revision === loadRevision) {
        publish(parse(raw))
      }
    })
    .catch(() => {})
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

const read = (): WorkspaceListPhoneOptions => options

export function setWorkspaceListPhoneOptions(patch: Partial<WorkspaceListPhoneOptions>): void {
  revision += 1
  publish({ ...options, ...patch })
  void persistMirrored(WORKSPACE_LIST_PHONE_OPTIONS_KEY, JSON.stringify(options)).catch(
    (error: unknown) => console.warn('Workspace list options could not be saved', error)
  )
}

export function useWorkspaceListPhoneOptions(): WorkspaceListPhoneOptions {
  return useSyncExternalStore(subscribe, read, read)
}
