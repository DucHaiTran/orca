import { useEffect, useMemo, useState } from 'react'
import { useNow } from '../../hooks/use-now'
import { publishRelayedStatuses, subscribeStatusAsks } from './host-offline-status'
import { useRecentPins } from './recent-pins'
import {
  recentStatusKey,
  type RecentRowStatus,
  type RelayedStatuses
} from './recent-relayed-status'
import { readRecentRowStatus } from './recent-row-status'
import { useRecentScreens } from './recent-screens'
import { RecentHostReads } from './RecentHostReads'
import { recentRowTurn, useRecentAgentReads } from './use-recent-agent-reads'
import { recentHostsToRead } from './recent-hosts-to-read'
import { recentSizeTarget } from './recent-size-target'
import { useSizeReads } from '../../session-sizes/use-session-size'

// A page renews its ask every 20 s while its Recent is open; one that went away stops being read for.
const ASK_LASTS_MS = 45_000

/** Reads the rows' status for the open page's Recent, which reaches only its own computer. App only. */
export function RecentStatusRelay() {
  const [until, setUntil] = useState(0)
  useEffect(
    () => subscribeStatusAsks((wanted) => setUntil(wanted ? Date.now() + ASK_LASTS_MS : 0)),
    []
  )
  useEffect(() => {
    if (until === 0) {
      return
    }
    const timer = setTimeout(() => setUntil(0), until - Date.now())
    return () => clearTimeout(timer)
  }, [until])
  return until > 0 ? <Relay /> : null
}

function Relay() {
  const recent = useRecentScreens()
  const pins = useRecentPins()
  const reads = useRecentAgentReads(true)
  const nowMs = useNow(15_000, true)
  const entries = useMemo(() => [...recent, ...pins], [recent, pins])
  const { hostIds, botHostIds } = useMemo(() => recentHostsToRead(entries), [entries])
  const rows = Object.fromEntries(
    entries.flatMap((entry): [string, RecentRowStatus][] => {
      const status = readRecentRowStatus(reads, entry, nowMs)
      // The page shows the row at the pane its session runs in, so that one's status goes along.
      const moved = status.runsIn && {
        ...entry,
        targetId: status.runsIn[0],
        paneKey: status.runsIn[1]
      }
      return [
        ...(Object.keys(status).length > 0
          ? [[recentStatusKey(entry), status] as [string, RecentRowStatus]]
          : []),
        ...(moved
          ? [
              [recentStatusKey(moved), readRecentRowStatus(reads, moved, nowMs)] as [
                string,
                RecentRowStatus
              ]
            ]
          : [])
      ]
    })
  )
  // Kept under a key the page is pushed, so its rows show them too.
  useSizeReads(
    entries.flatMap((entry) => {
      const target = recentSizeTarget(entry)
      return target ? [{ target, turn: recentRowTurn(reads, entry) }] : []
    })
  )
  const value = JSON.stringify(rows)
  useEffect(() => {
    // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: `value` is `rows` written out above.
    publishRelayedStatuses({ at: Date.now(), rows: JSON.parse(value) as RelayedStatuses })
  }, [value, nowMs])
  return <RecentHostReads hostIds={hostIds} botHostIds={botHostIds} />
}
