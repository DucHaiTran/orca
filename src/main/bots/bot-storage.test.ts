import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { measureBotChats, measureBotWorkers } from './bot-storage'
import { measureFolderFiles } from './bot-storage-files'

it('counts each transcript once, as a worker’s or as the bot’s chat', async () => {
  const transcripts: Record<string, { path: string; bytes: number }[]> = {
    root: [{ path: '/t/a', bytes: 100 }],
    // A worker's chat that went on in a second session, whose file it shares with another worker.
    next: [{ path: '/t/b', bytes: 20 }],
    other: [{ path: '/t/b', bytes: 20 }]
  }
  const { workers, paths } = await measureBotWorkers(
    {
      sessions: new Map([
        ['root', ['root', 'next']],
        ['other', ['other']],
        ['gone', ['gone']]
      ]),
      elsewhere: 2
    },
    async (id) => transcripts[id] ?? null
  )
  expect(workers).toEqual({ count: 5, bytes: 120, unsized: 3 })
  expect(
    measureBotChats(
      [
        { filePath: '/t/a', sizeBytes: 100 },
        { filePath: '/t/c', sizeBytes: 7 },
        { filePath: '/t/c', sizeBytes: 7 },
        // The same chat again from Orca's database, and one with no transcript left.
        { filePath: '/o/agent-session-domain.db#orca-journal:c' },
        { filePath: '/o/agent-session-domain.db#orca-journal:d' }
      ],
      paths
    )
  ).toEqual({ count: 1, bytes: 7 })
})

it('measures a home’s own files only, and says nothing past its bound', async () => {
  const root = await mkdtemp(join(tmpdir(), 'orca-bot-storage-'))
  try {
    const home = join(root, 'home')
    await mkdir(join(home, 'memory'), { recursive: true })
    await writeFile(join(root, 'outside'), 'x'.repeat(500))
    await writeFile(join(home, 'SOUL.md'), 'x'.repeat(10))
    await writeFile(join(home, 'memory', 'note.md'), 'x'.repeat(5))
    await writeFile(join(home, 'chat.jsonl'), 'x'.repeat(300))
    await symlink(root, join(home, 'loop'))
    const skip = new Set([join(home, 'chat.jsonl')])
    expect(await measureFolderFiles(home, skip)).toEqual({ count: 2, bytes: 15 })
    expect(await measureFolderFiles(home, skip, 3)).toBeNull()
    expect(await measureFolderFiles(join(root, 'missing'), skip)).toBeNull()
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
