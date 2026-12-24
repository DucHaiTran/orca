import { useEffect } from 'react'
import { Platform } from 'react-native'
import { hostBotsKey, readHostBots } from '../../bots/host-bots-read'
import {
  HOST_LIST_TARGET,
  hostWorktreeCatalogQuery,
  NO_HOST_LIST_INPUT
} from '../../host-screen/catalog/host-list-queries'
import { peekHosts } from '../../host-catalog/host-store'
import { useHostQuery } from '../../query/host-query'
import { useHostClient } from '../../transport/connection/host-client-hooks'

// Change events bring most updates sooner; this catches hosts that send none.
const LIST_READ_MS = 10_000
const BOTS_READ_MS = 20_000

/** Keeps the rows' computers read while mounted, whatever screen Recent was opened from. */
export function RecentHostReads({
  hostIds,
  botHostIds
}: {
  hostIds: readonly string[]
  /** The computers with a bot's row, for its picture and whether its items wait on you. */
  botHostIds: ReadonlySet<string>
}) {
  // A page's one client answers for any host id it is asked for, always as its own computer.
  const own = Platform.OS === 'web' ? peekHosts() : null
  const reached = own ? hostIds.filter((hostId) => own.some((host) => host.id === hostId)) : hostIds
  return reached.map((hostId) => (
    <HostRead key={hostId} hostId={hostId} bots={botHostIds.has(hostId)} />
  ))
}

function HostRead({ hostId, bots }: { hostId: string; bots: boolean }) {
  // Passive: opening Recent never dials a computer.
  const { client, state } = useHostClient(hostId, { passive: true })
  const connected = state === 'connected' ? client : null
  useHostQuery(
    hostWorktreeCatalogQuery,
    { hostId, client: connected },
    HOST_LIST_TARGET,
    NO_HOST_LIST_INPUT,
    { refetchInterval: LIST_READ_MS, notifyOnChangeProps: [] }
  )
  useEffect(() => {
    if (!bots || !connected) {
      return
    }
    const read = () => void readHostBots(connected, hostBotsKey(hostId))
    read()
    const timer = setInterval(read, BOTS_READ_MS)
    return () => clearInterval(timer)
  }, [bots, connected, hostId])
  return null
}
