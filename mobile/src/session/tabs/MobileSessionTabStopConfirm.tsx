import { useEffect, useRef, useState } from 'react'
import { ConfirmModal } from '../../components/sheets/ConfirmModal'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { closeActionLabel, closeQuestion } from '../menu/close-words'
import type { MobileSessionTab } from './mobile-session-tabs'
import type { MobileSessionTabSummary } from './mobile-session-tab-rows'
import { finishedMobileSessionTabs } from './mobile-session-tabs-sheet-sections'
import type { MobileSessionTabStop } from './mobile-session-tab-stop'
import { useTabStopOwnerNote, type TabStopPlace } from './use-tab-stop-owner-note'

export {
  mobileSessionTabStopKind,
  mobileSessionTabStopPrompt,
  useMobileSessionKeepRunningOnClose,
  type MobileSessionTabStop
} from './mobile-session-tab-stop'

/** The confirm for a close that asks first; `ask` opens it, confirming closes every tab named. */
export function useMobileSessionTabStopConfirm(
  closeTab: (tab: MobileSessionTab, closingTogether: readonly string[]) => Promise<unknown>,
  rows: readonly MobileSessionTabSummary[],
  activeTabId: string | null,
  place: TabStopPlace
) {
  const t = useMobileTranslation()
  // The confirm answers after the sheet has gone; a named tab may have started working, or closed, since.
  const latestRef = useRef({ rows, activeTabId })
  useEffect(() => {
    latestRef.current = { rows, activeTabId }
  })
  const stillFinished = (tabIds: readonly string[]) =>
    finishedMobileSessionTabs(latestRef.current.rows, latestRef.current.activeTabId)
      .filter((row) => tabIds.includes(row.tab.id))
      .map((row) => row.tab)
  // Kept after the confirm closes, so its words hold still while it slides away.
  const [stop, setStop] = useState<MobileSessionTabStop | null>(null)
  const [open, setOpen] = useState(false)
  const ask = (next: MobileSessionTabStop) => {
    setStop(next)
    setOpen(true)
  }
  const note = useTabStopOwnerNote(
    place,
    stop && stop.kind !== 'finished' ? (stop.running ?? null) : null
  )
  const title = stop?.title ?? ''
  const count = stop?.tabs.length ?? 0
  const copy =
    stop?.kind === 'finished'
      ? {
          title:
            count === 1
              ? t('session.tabsSheet.closeFinishedTitle_one', 'Close {{count}} finished tab?', {
                  count
                })
              : t('session.tabsSheet.closeFinishedTitle_other', 'Close {{count}} finished tabs?', {
                  count
                }),
          message: undefined,
          confirm:
            count === 1
              ? t('session.bulkTabClose.confirm_one', 'Close {{count}} tab', { count })
              : t('session.bulkTabClose.confirm_other', 'Close {{count}} tabs', { count })
        }
      : {
          title: closeQuestion(stop?.closes ?? 'tab', title, t),
          message:
            stop?.kind === 'waiting'
              ? t(
                  'session.tabsSheet.stopWaiting',
                  '{{title}} is waiting for you. Closing stops it.',
                  { title }
                )
              : t(
                  'session.tabsSheet.stopWorking',
                  '{{title}} is still working. Closing stops it.',
                  { title }
                ),
          confirm: closeActionLabel(stop?.closes ?? 'tab', t)
        }
  const confirm = (
    <ConfirmModal
      visible={open}
      title={copy.title}
      message={[copy.message, note].filter(Boolean).join(' ') || undefined}
      confirmLabel={copy.confirm}
      destructive
      onConfirm={() => {
        const named = stop?.tabs ?? []
        const closing =
          stop?.kind === 'finished' ? stillFinished(named.map((tab) => tab.id)) : named
        const ids = closing.map((tab) => tab.id)
        void (async () => {
          for (const tab of closing) {
            // Closes go one by one; skip a finished tab that was opened or restarted meanwhile.
            if (stop?.kind === 'finished' && stillFinished([tab.id]).length === 0) {
              continue
            }
            await closeTab(tab, ids)
          }
        })()
      }}
      onCancel={() => setOpen(false)}
    />
  )
  return { ask, confirm }
}
