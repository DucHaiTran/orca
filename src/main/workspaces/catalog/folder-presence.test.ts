import { mkdir, mkdtemp, rm, symlink, utimes } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { readFolderPresence, readMissingWorkspaceFolder } from './folder-presence'

let root: string

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'folder-presence-'))
})
afterEach(() => rm(root, { recursive: true, force: true }))

describe('readFolderPresence', () => {
  it('calls a folder missing only beside something that is still there', async () => {
    await mkdir(join(root, 'kept'))
    expect(await readFolderPresence(join(root, 'kept'))).toBe('present')
    expect(await readFolderPresence(join(root, 'gone'))).toBe('missing')
    expect(await readFolderPresence(join(root, 'gone', 'deeper'))).toBe('missing')
  })

  it('never calls a folder missing under a mount folder that was never written to', async () => {
    const mountPoint = join(root, 'nas')
    await mkdir(mountPoint)
    expect(await readFolderPresence(join(mountPoint, 'repo'))).toBe('unreachable')
    // The last child was deleted later, which an unmounted drive cannot do to its mount folder.
    const later = new Date(Date.now() + 60_000)
    await utimes(mountPoint, later, later)
    expect(await readFolderPresence(join(mountPoint, 'repo'))).toBe('missing')
  })

  it.skipIf(process.platform === 'win32')(
    'treats system mount folders and dangling links as unmounted',
    async () => {
      expect(await readFolderPresence('/media/orca-no-such-user/orca-no-such-drive/repo')).toBe(
        'unreachable'
      )
      expect(await readFolderPresence('/mnt/orca-no-such-drive/repo')).toBe('unreachable')
      await symlink(join(root, 'nowhere'), join(root, 'link'))
      expect(await readFolderPresence(join(root, 'link'))).toBe('unreachable')
    }
  )
})

describe('readMissingWorkspaceFolder', () => {
  it('names which folder is gone, and says neither while a drive may be unmounted', async () => {
    const repo = join(root, 'repo')
    const checkout = join(root, 'checkout')
    await mkdir(repo)
    await mkdir(checkout)
    await mkdir(join(root, 'nas'))
    expect(await readMissingWorkspaceFolder(repo, checkout)).toBeUndefined()
    expect(await readMissingWorkspaceFolder(repo, join(root, 'gone'))).toBe('workspace')
    expect(await readMissingWorkspaceFolder(join(root, 'gone'), checkout)).toBe('project')
    expect(await readMissingWorkspaceFolder(join(root, 'nas', 'repo'), checkout)).toBe(
      'unreachable'
    )
  })
})
