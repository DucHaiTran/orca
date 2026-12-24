import { appendFile, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { readAiVaultTurnTokens } from './read-turn-tokens'

const SESSION = 'a1b2c3d4-0000-4000-8000-000000000001'
let root: string
let transcript: string

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'orca-turn-tokens-'))
  transcript = join(root, `${SESSION}.jsonl`)
})
afterEach(() => rm(root, { recursive: true, force: true }))

const at = (second: number): string => new Date(second * 1000).toISOString()
const lines = (rows: object[]): string => rows.map((row) => `${JSON.stringify(row)}\n`).join('')

function call(
  second: number,
  id: string,
  [input, cacheWrite, cacheRead, output]: [number, number, number, number],
  extra: object = {},
  model = 'claude-opus-5-6'
): object {
  return {
    type: 'assistant',
    uuid: `${id}-${second}-${Math.random()}`,
    timestamp: at(second),
    requestId: `req-${id}`,
    perTurnEffort: 'medium',
    ...extra,
    message: {
      id,
      model,
      role: 'assistant',
      content: [],
      usage: {
        input_tokens: input,
        cache_creation_input_tokens: cacheWrite,
        cache_read_input_tokens: cacheRead,
        output_tokens: output
      }
    }
  }
}

const read = (turns: { id: string; startedAt: number }[], agent: 'claude' | 'codex' = 'claude') =>
  readAiVaultTurnTokens({ agent, sessionId: SESSION, transcriptPath: transcript, turns }, null)

describe('readAiVaultTurnTokens', () => {
  it('counts a request once however many rows repeat it, and each turn alone', async () => {
    await writeFile(
      transcript,
      lines([
        call(11, 'one', [2, 100, 1000, 5]),
        call(12, 'one', [2, 100, 1000, 40]),
        call(13, 'two', [3, 50, 1100, 7]),
        // The same request again after another one.
        call(14, 'one', [2, 100, 1000, 40]),
        call(21, 'three', [1, 10, 1200, 9])
      ])
    )
    const { turns, session } = await read([
      { id: 'second', startedAt: 20_000 },
      { id: 'first', startedAt: 10_000 }
    ])
    expect(
      turns.map(({ id, main, contextTokens }) => [id, main.calls, main.tokens, contextTokens])
    ).toEqual([
      ['first', 2, { input: 5, cacheWrite: 150, cacheRead: 2100, output: 47 }, 1153],
      ['second', 1, { input: 1, cacheWrite: 10, cacheRead: 1200, output: 9 }, 1211]
    ])
    expect(session?.main.tokens).toEqual({ input: 6, cacheWrite: 160, cacheRead: 3300, output: 56 })
  })

  it('names the model and effort each turn really used, and leaves out what an old row lacks', async () => {
    await writeFile(
      transcript,
      lines([
        call(11, 'a', [1, 0, 0, 1], { perTurnEffort: undefined }, 'claude-opus-5-5'),
        call(21, 'b', [1, 0, 0, 1]),
        call(22, 'c', [1, 0, 0, 1], { perTurnEffort: 'high' }, 'claude-sonnet-5-6'),
        call(31, 'd', [1, 0, 0, 1], { perTurnEffort: null, effort: 'low' }),
        { ...call(41, 'e', [0, 0, 0, 0], {}, '<synthetic>') }
      ])
    )
    const { turns } = await read([
      { id: '1', startedAt: 10_000 },
      { id: '2', startedAt: 20_000 },
      { id: '3', startedAt: 30_000 },
      { id: '4', startedAt: 40_000 }
    ])
    expect(turns.map(({ id, main }) => [id, main.models])).toEqual([
      ['1', [{ model: 'claude-opus-5-5' }]],
      [
        '2',
        [
          { model: 'claude-opus-5-6', effort: 'medium' },
          { model: 'claude-sonnet-5-6', effort: 'high' }
        ]
      ],
      ['3', [{ model: 'claude-opus-5-6', effort: 'low' }]]
    ])
  })

  it('gives a quick reply to its own turn though the host saw that turn start a moment later', async () => {
    const prompt = (second: number) => ({
      type: 'user',
      timestamp: at(second),
      message: { role: 'user', content: 'hi' }
    })
    await writeFile(
      transcript,
      lines([
        prompt(10),
        call(11, 'a', [1, 0, 0, 1]),
        call(15, 'b', [2, 0, 0, 1]),
        prompt(20),
        call(29.9, 'c', [4, 0, 0, 1]),
        call(35, 'd', [8, 0, 0, 1]),
        // The agent woke on its own: nothing in the transcript opens this turn.
        call(41, 'e', [16, 0, 0, 1])
      ])
    )
    const { turns } = await read([
      { id: '1', startedAt: 11_100 },
      { id: '2', startedAt: 30_000 },
      { id: '3', startedAt: 40_000 }
    ])
    expect(turns.map(({ id, main }) => [id, main.tokens.input])).toEqual([
      ['1', 3],
      ['2', 12],
      ['3', 16]
    ])
  })

  it('keeps subagents apart, on the turn that gave them the work', async () => {
    await writeFile(
      transcript,
      lines([call(11, 'm1', [1, 0, 10, 1]), call(21, 'm2', [1, 0, 20, 1])])
    )
    const directory = join(root, SESSION, 'subagents')
    await mkdir(directory, { recursive: true })
    const prompt = (second: number) => ({
      type: 'user',
      timestamp: at(second),
      message: { role: 'user', content: 'do this' }
    })
    await writeFile(
      join(directory, 'agent-x.jsonl'),
      lines([
        prompt(12),
        call(13, 's1', [1, 5, 0, 2]),
        // Still working after the next turn began.
        call(25, 's2', [1, 0, 5, 2]),
        prompt(26),
        call(27, 's3', [7, 0, 0, 3])
      ])
    )
    const { turns, session } = await read([
      { id: 'first', startedAt: 10_000 },
      { id: 'second', startedAt: 20_000 }
    ])
    expect(turns.map((turn) => [turn.main.tokens.cacheRead, turn.subagents?.tokens])).toEqual([
      [10, { input: 2, cacheWrite: 5, cacheRead: 5, output: 4 }],
      [20, { input: 7, cacheWrite: 0, cacheRead: 0, output: 3 }]
    ])
    expect([session?.main.calls, session?.subagents?.calls, session?.subagents?.agents]).toEqual([
      2, 3, 1
    ])
  })

  it('counts what a stopped turn had spent, and says nothing for one stopped before any reply', async () => {
    await writeFile(
      transcript,
      lines([
        call(11, 'partial', [2, 30, 400, 3]),
        {
          type: 'user',
          timestamp: at(12),
          message: {
            role: 'user',
            content: [{ type: 'text', text: '[Request interrupted by user]' }]
          }
        }
      ])
    )
    const { turns } = await read([
      { id: 'stopped', startedAt: 10_000 },
      { id: 'never answered', startedAt: 20_000 }
    ])
    expect(turns.map(({ id, main }) => [id, main.calls, main.tokens.output])).toEqual([
      ['stopped', 1, 3]
    ])
  })

  it('prices a compaction from the running totals around it, only when nothing else is mixed in', async () => {
    const total = (cacheRead: number, output: number) => ({
      type: 'cost-state',
      startTime: 5,
      modelUsage: {
        'claude-opus-5-6[1m]': {
          inputTokens: 1,
          outputTokens: output,
          cacheReadInputTokens: cacheRead,
          cacheCreationInputTokens: 0
        }
      }
    })
    const boundary = (second: number) => ({
      type: 'system',
      subtype: 'compact_boundary',
      timestamp: at(second),
      compactMetadata: { trigger: 'manual', preTokens: 1000, postTokens: 90 }
    })
    await writeFile(
      transcript,
      lines([
        call(11, 'a', [1, 0, 1000, 10]),
        total(1000, 10),
        boundary(21),
        total(2000, 60),
        boundary(31),
        total(9000, 70)
      ])
    )
    const { turns, session } = await read([
      { id: 'answer', startedAt: 10_000 },
      { id: 'clean', startedAt: 20_000 },
      { id: 'mixed', startedAt: 30_000 }
    ])
    expect(turns.map((turn) => turn.compactions?.[0]?.estimated)).toEqual([
      undefined,
      { input: 0, cacheWrite: 0, cacheRead: 1000, output: 50 },
      undefined
    ])
    expect(session).toMatchObject({
      compactions: 2,
      contextTokens: 90,
      unlisted: { input: 0, cacheWrite: 0, cacheRead: 8000, output: 60 }
    })
  })

  it('reads on from where it stopped, taking a half-written row once it is whole', async () => {
    const filler = { type: 'attachment', text: 'x'.repeat(20_000) }
    const last = JSON.stringify(call(12, 'b', [1, 0, 0, 2]))
    await writeFile(transcript, lines([filler, call(11, 'a', [1, 0, 0, 1])]) + last.slice(0, 40))
    const turns = [{ id: 't', startedAt: 10_000 }]
    expect((await read(turns)).turns[0]?.main.calls).toBe(1)
    await appendFile(transcript, `${last.slice(40)}\n`)
    expect((await read(turns)).turns[0]?.main).toMatchObject({ calls: 2, tokens: { output: 3 } })
    // Rewritten under the same name, as a rewind does.
    await writeFile(transcript, lines([call(11, 'z', [9, 0, 0, 9])]))
    expect((await read(turns)).turns[0]?.main).toMatchObject({ calls: 1, tokens: { input: 9 } })
  })

  it('takes cache reads out of what Codex calls input', async () => {
    const usage = {
      input_tokens: 900,
      cached_input_tokens: 600,
      output_tokens: 30,
      total_tokens: 930
    }
    await writeFile(
      transcript,
      lines([
        {
          timestamp: at(10),
          type: 'turn_context',
          payload: { turn_id: 't', model: 'gpt-5.5', effort: 'high' }
        },
        {
          timestamp: at(11),
          type: 'event_msg',
          payload: {
            type: 'token_count',
            info: { total_token_usage: usage, last_token_usage: usage }
          }
        }
      ])
    )
    const { turns } = await read([{ id: 't', startedAt: 9_000 }], 'codex')
    expect(turns[0]?.main).toEqual({
      calls: 1,
      tokens: { input: 300, cacheWrite: 0, cacheRead: 600, output: 30 },
      models: [{ model: 'gpt-5.5', effort: 'high' }]
    })
  })
})
