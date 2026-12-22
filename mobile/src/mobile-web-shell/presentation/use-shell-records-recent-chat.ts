import { useEffect, useState } from 'react'
import { groupList } from '../../bots/bot-group-operations'
import { botHomeWorktreeId, hostBotsKey, readHostBots } from '../../bots/host-bots-read'
import { recordRecentScreen } from '../../navigation/recent/recent-screens'
import { useHostClient } from '../../transport/connection/host-client-hooks'

const CHAT_LOCATION = /^\/h\/([^/?#]+)\/(session|group)\/([^/?#]+)\/?(\?[^#]*)?(?:#.*)?$/

type ChatLocation = { hostId: string; kind: 'session' | 'group'; id: string }

function readChatLocation(location: string): ChatLocation | null {
  const match = CHAT_LOCATION.exec(location)
  // Another computer's chat needs that computer's bot list; the page's own record covers it.
  if (!match || new URLSearchParams(match[4] ?? '').has('executionHost')) {
    return null
  }
  try {
    return {
      hostId: decodeURIComponent(match[1]!),
      kind: match[2] as ChatLocation['kind'],
      id: decodeURIComponent(match[3]!)
    }
  } catch {
    return null
  }
}

/**
 * Notes a bot chat or group room the page shows in Recent. An older page served by the host
 * records nothing, so the shell does it from where the page says it is. True once this chat is noted.
 */
export function useShellRecordsRecentChat(hostId: string, location: string): boolean {
  const { client, state } = useHostClient(hostId, { passive: true })
  const chat = readChatLocation(location)
  const chatHostId = chat?.hostId
  const kind = chat?.kind
  const id = chat?.id
  const [noted, setNoted] = useState<string | null>(null)
  useEffect(() => {
    if (!client || state !== 'connected' || chatHostId !== hostId || !kind || !id) {
      return
    }
    let live = true
    void (async () => {
      if (kind === 'group') {
        const groups = await groupList
          .request(client, undefined)
          .then((reply) => groupList.interpret(reply).groups)
          .catch(() => null)
        const group = groups?.find((candidate) => candidate.id === id)
        if (live && group) {
          recordRecentScreen({ kind: 'group', title: group.name, hostId, targetId: id })
          setNoted(id)
        }
        return
      }
      const read = await readHostBots(client, hostBotsKey(hostId))
      const bot =
        read.kind === 'bots'
          ? read.bots.find((candidate) => botHomeWorktreeId(candidate) === id)
          : undefined
      if (live && bot) {
        recordRecentScreen({
          kind: 'bot',
          title: bot.name,
          hostId,
          targetId: id,
          botId: bot.id,
          ...(bot.avatar ? { botAvatar: bot.avatar } : {})
        })
        setNoted(id)
      }
    })()
    return () => {
      live = false
    }
  }, [client, state, hostId, chatHostId, kind, id])
  return id !== undefined && noted === id
}
