import { useContext, useEffect, useMemo, useState } from 'react'
import type { StructuredAgentTurnTiming } from '../../../../../src/shared/agent-session/view/structured-agent-session-turn-timing'
import type { NativeChatMessage } from '../../../../../src/shared/native-chat/native-chat-types'
import type { AiVaultTurnTokens } from '../../../../../src/shared/ai-vault/contracts/ai-vault-turn-tokens'
import { MobileNativeChatRootItemSourceContext } from '../transcript/projection/mobile-native-chat-item-read'
import {
  turnBoundaries,
  turnsToRead,
  withTurnTokens,
  type KnownTurnTokens
} from './mobile-turn-token-boundaries'
import { turnTokensRead } from './mobile-turn-tokens-read'

/** Null where the chat has no figures to ask for. */
export type MobileTurnTokens = {
  /** Undefined while the first answer is on its way; null: the agent reported nothing for it. */
  of: (turnKey: string) => AiVaultTurnTokens | null | undefined
} | null

const NO_TURNS: ReturnType<typeof turnBoundaries> = { turns: [], unclear: new Set() }
const NOTHING_KNOWN: KnownTurnTokens = { figures: new Map() }
const KEPT_CHATS = 12
// The agent writes a turn's last rows a moment after it settles.
const SETTLE_DELAY_MS = 2_500
const FIRST_LIVE_READ_MS = 3_000
const LIVE_READ_MS = 15_000

const knownByChat = new Map<string, KnownTurnTokens>()

function keep(sessionId: string, known: KnownTurnTokens): void {
  knownByChat.delete(sessionId)
  knownByChat.set(sessionId, known)
  for (const oldest of [...knownByChat.keys()].slice(0, -KEPT_CHATS)) {
    knownByChat.delete(oldest)
  }
}

/** The same set while its members are, so a streamed word never rebuilds the rows. */
function useStableSet(ids: readonly string[]): ReadonlySet<string> {
  const key = ids.join('\0')
  return useMemo(() => new Set(key === '' ? [] : key.split('\0')), [key])
}

/** What each loaded turn spent. Reads when turns load, start or settle and slowly while one runs, never per streamed word. */
export function useMobileTurnTokens({
  enabled,
  timings,
  rows,
  turnKeys,
  working
}: {
  enabled: boolean
  timings: ReadonlyMap<string, StructuredAgentTurnTiming | null>
  rows: readonly NativeChatMessage[]
  turnKeys: readonly (string | undefined)[]
  working: boolean
}): MobileTurnTokens {
  const root = useContext(MobileNativeChatRootItemSourceContext)
  const client = enabled ? (root?.client ?? null) : null
  const sessionId = root?.sessionId ?? null
  const { turns, unclear } = useMemo(
    () => (client ? turnBoundaries(timings, rows, turnKeys) : NO_TURNS),
    [client, rows, timings, turnKeys]
  )
  const readable = useStableSet(turns.flatMap(({ id }) => (unclear.has(id) ? [] : [id])))
  const [read, setRead] = useState<{
    sessionId: string
    known: KnownTurnTokens
    failed: boolean
  } | null>(null)
  const running = [...timings.values()].filter((timing) => timing?.state === 'running').length
  const trigger = `${turns.length}:${turns[0]?.id}:${turns.at(-1)?.id}:${running}:${working}`

  useEffect(() => {
    if (!client || !sessionId || turns.length === 0) {
      return
    }
    let current = true
    let timer: ReturnType<typeof setTimeout> | undefined
    const readNow = async () => {
      const asked = turnsToRead(turns, knownByChat.get(sessionId) ?? NOTHING_KNOWN)
      let answered: readonly AiVaultTurnTokens[] | null = null
      try {
        const reply = await turnTokensRead.request(client, {
          chatSessionId: sessionId,
          turns: [...asked]
        })
        answered = turnTokensRead.interpret(reply).turns
      } catch {
        // Unknown figures draw as none; the next trigger asks again.
      }
      const before = knownByChat.get(sessionId) ?? NOTHING_KNOWN
      const known = answered ? withTurnTokens(before, turns, asked, answered) : before
      if (answered) {
        keep(sessionId, known)
      }
      if (current) {
        setRead({ sessionId, known, failed: answered === null })
      }
    }
    const later = (delay: number, repeat: boolean) => {
      timer = setTimeout(() => {
        void readNow().then(() => current && repeat && later(LIVE_READ_MS, true))
      }, delay)
    }
    void readNow()
    later(working ? FIRST_LIVE_READ_MS : SETTLE_DELAY_MS, working)
    return () => {
      current = false
      clearTimeout(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `trigger` names what changed in `turns` and `working`; their identity changes far more often.
  }, [client, sessionId, trigger])

  return useMemo(() => {
    if (!client || !sessionId) {
      return null
    }
    const mine = read?.sessionId === sessionId ? read : null
    const { figures } = mine?.known ?? knownByChat.get(sessionId) ?? NOTHING_KNOWN
    const failed = mine?.failed === true
    return {
      of: (turnKey) =>
        !readable.has(turnKey) || (failed && !figures.has(turnKey)) ? null : figures.get(turnKey)
    }
  }, [client, sessionId, read, readable])
}
