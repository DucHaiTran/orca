import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { cachedHostWorktrees } from '../../host-screen/catalog/host-list-queries'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import type { RpcClient } from '../../transport/rpc/rpc-client-contract'
import { useSessionBotOwnerName } from '../menu/use-session-menu-actions'
import type { MobileSessionTab } from './mobile-session-tabs'
import {
  readMobileWorkerAutoClose,
  useHostKeepsWorkersOpen,
  workerSubjectOf
} from './mobile-worker-auto-close'

export type TabStopPlace = {
  client: RpcClient | null
  hostId: string | undefined
  worktreeId: string
}

/** Who else loses work when this tab stops: the bot that owns its workspace, or the agent that handed it out. */
export function useTabStopOwnerNote(
  { client, hostId, worktreeId }: TabStopPlace,
  /** Null while nothing is being asked. */
  tab: MobileSessionTab | null
): string | null {
  const t = useMobileTranslation()
  const queryClient = useQueryClient()
  const row = tab
    ? cachedHostWorktrees(queryClient, hostId)?.find((item) => item.worktreeId === worktreeId)
    : undefined
  const owner = row?.botOwner && !row.botOwner.released ? row.botOwner.botId : undefined
  const bot = useSessionBotOwnerName(owner)
  const supported = useHostKeepsWorkersOpen()
  const [workerTabId, setWorkerTabId] = useState<string | null>(null)
  useEffect(() => {
    const subject = workerSubjectOf(tab ?? undefined)
    if (!client || !tab || !subject || !supported) {
      return
    }
    let live = true
    void readMobileWorkerAutoClose(client, subject).then((state) => {
      if (live && state) {
        setWorkerTabId(tab.id)
      }
    })
    return () => {
      live = false
    }
  }, [client, supported, tab])
  if (bot) {
    return t(
      'session.menu.botOwnsWarning',
      '{{bot}} owns this session and may still be using it.',
      { bot }
    )
  }
  return tab && workerTabId === tab.id
    ? t('session.tabsSheet.stopWorker', 'Another agent handed it this work, which ends here.')
    : null
}
