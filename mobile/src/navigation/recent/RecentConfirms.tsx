import { ConfirmContent } from '../../components/sheets/ConfirmModal'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'

type Answer = { onCancel: () => void; onConfirm: () => void }

export function ClearRecentConfirm({ keepsPins, ...answer }: Answer & { keepsPins: boolean }) {
  const t = useMobileTranslation()
  return (
    <ConfirmContent
      title={t('recent.clearTitle', 'Clear Recent?')}
      message={[
        t(
          'recent.clearMessage',
          'Forgets the screens this phone opened. Sessions still open on your computers stay listed.'
        ),
        ...(keepsPins ? [t('recent.clearKeepsPins', 'Pinned rows are kept.')] : [])
      ].join(' ')}
      confirmLabel={t('recent.clear', 'Clear')}
      destructive
      {...answer}
    />
  )
}

/** Asked before a closed session's row goes; its history is not touched. */
export function ForgetRecentConfirm({
  title,
  pinned,
  ...answer
}: Answer & { title: string; pinned: boolean }) {
  const t = useMobileTranslation()
  return (
    <ConfirmContent
      title={t('recent.forgetTitle', 'Remove from Recent?')}
      message={[
        t(
          'recent.forgetMessage',
          '“{{title}}” is closed. This removes its row only; its history stays on the computer.',
          { title }
        ),
        ...(pinned ? [t('recent.forgetUnpins', 'Its pin goes too.')] : [])
      ].join(' ')}
      confirmLabel={t('recent.removeShort', 'Remove')}
      destructive
      {...answer}
    />
  )
}
