import { useState } from 'react'
import { ConfirmModal } from '../../../../components/sheets/ConfirmModal'
import { SettingsSection } from '../../../../settings/settings-screen-frame'
import { useMobileTranslation } from '../../../../i18n/use-mobile-translation'
import type { CustomKey } from '../../../key-input/terminal-custom-keys'
import { useTerminalKeyPad } from '../../../key-input/terminal-key-pad'
import {
  keyPadConfirmContent,
  keyPadPageRows,
  keyPadSwitchRow,
  type KeyPadConfirm
} from './key-pad-option-rows'

/** The two-row pad's switch and pages, at the top of Settings' Key row screen. */
export function TerminalKeyPadSettingsSection({ customKeys }: { customKeys: CustomKey[] }) {
  const t = useMobileTranslation()
  const pad = useTerminalKeyPad()
  const [confirm, setConfirm] = useState<KeyPadConfirm | null>(null)
  if (!pad) {
    return null
  }
  return (
    <>
      <SettingsSection
        first
        title={t('session.terminalKeyPad.title', 'Key pad')}
        footer={
          pad.enabled
            ? t(
                'session.terminalKeyPad.settingsFooterOn',
                'In a terminal, tap + on your own page to add a key, hold a key to change it, or hold and drag to move it. The toolbar below is used when the key pad is off.'
              )
            : t(
                'session.terminalKeyPad.settingsFooterOff',
                'Shows two rows of keys on every terminal, with pages you can swipe between.'
              )
        }
      >
        {[
          keyPadSwitchRow(pad, t),
          ...(pad.enabled ? keyPadPageRows({ pad, customKeys, t, onConfirm: setConfirm }) : [])
        ]}
      </SettingsSection>
      <ConfirmModal
        visible={confirm !== null}
        {...(confirm ? keyPadConfirmContent(confirm, t) : { title: '' })}
        destructive
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          confirm?.run()
          setConfirm(null)
        }}
      />
    </>
  )
}
