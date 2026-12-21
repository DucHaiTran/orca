import { useState } from 'react'
import { Text, View } from 'react-native'
import { BottomDrawer } from '../../../../components/bottom-drawer/BottomDrawer'
import { ListGroup } from '../../../../components/list/ListGroup'
import { SheetHeader } from '../../../../components/nav-bar/SheetHeader'
import { ConfirmContent } from '../../../../components/sheets/ConfirmModal'
import { spacing } from '../../../../theme/mobile-theme'
import { useThemedStyles } from '../../../../theme/themed-styles'
import { useMobileTranslation } from '../../../../i18n/use-mobile-translation'
import type { CustomKey } from '../../../key-input/terminal-custom-keys'
import type { TerminalKeyPad } from '../../../key-input/terminal-key-pad'
import { keyPadStylesSheet } from './key-pad-styles'
import {
  keyPadConfirmContent,
  keyPadPageRows,
  keyPadSwitchRow,
  type KeyPadConfirm
} from './key-pad-option-rows'

/** Opened from the pad itself: the switch back to the toolbar, and its pages. */
export function KeyPadOptionsSheet({
  visible,
  pad,
  customKeys,
  onClose
}: {
  visible: boolean
  pad: TerminalKeyPad
  customKeys: readonly CustomKey[]
  onClose: () => void
}) {
  const styles = useThemedStyles(keyPadStylesSheet)
  const t = useMobileTranslation()
  const [confirm, setConfirm] = useState<KeyPadConfirm | null>(null)
  return (
    <BottomDrawer
      visible={visible}
      onClose={onClose}
      onAfterClose={() => setConfirm(null)}
      scrollResetKey={confirm ? 'confirm' : null}
    >
      {confirm ? (
        <ConfirmContent
          {...keyPadConfirmContent(confirm, t)}
          destructive
          onCancel={() => setConfirm(null)}
          onConfirm={() => {
            confirm.run()
            setConfirm(null)
          }}
        />
      ) : (
        <>
          <SheetHeader title={t('session.terminalKeyPad.title', 'Key pad')} onClose={onClose} />
          <Text style={styles.sheetHint}>
            {t(
              'session.terminalKeyPad.hint',
              'Swipe the pad to turn pages. On your own pages, tap + to add a key, hold a key to change it, or hold and drag to move it.'
            )}
          </Text>
          <ListGroup>{keyPadPageRows({ pad, customKeys, t, onConfirm: setConfirm })}</ListGroup>
          <View style={{ height: spacing.lg }} />
          <ListGroup>{[keyPadSwitchRow(pad, t)]}</ListGroup>
          <Text style={[styles.sheetHint, { marginTop: spacing.sm }]}>
            {t(
              'session.terminalKeyPad.turnBackOn',
              'Turn it back on in Settings > Terminal > Key row.'
            )}
          </Text>
        </>
      )}
    </BottomDrawer>
  )
}
