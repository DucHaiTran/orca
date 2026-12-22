import { Pressable, View } from 'react-native'
import { ChevronDown, ChevronUp, Trash2, type LucideIcon } from 'lucide-react-native'
import { MobileSwitch } from '../../../../components/controls/MobileSwitch'
import { ListRow } from '../../../../components/list/ListGroup'
import { useThemedStyles } from '../../../../theme/themed-styles'
import { useMobileColors } from '../../../../theme/use-mobile-color-scheme'
import type { Translate } from '../../../../i18n/mobile-i18n'
import type { CustomKey } from '../../../key-input/terminal-custom-keys'
import { terminalKeyPadKey } from '../../../key-input/terminal-key-pad-keys'
import {
  KEY_PAD_MAX_PAGES,
  addKeyPadPage,
  moveKeyPadPage,
  removeKeyPadPage,
  resetTerminalKeyPadPages,
  setFixedKeyPadPageHidden,
  setTerminalKeyPadEnabled,
  terminalKeyPadPages,
  updateTerminalKeyPadPages,
  type TerminalKeyPad,
  type TerminalKeyPadPage,
  type TerminalKeyPadPagesChange
} from '../../../key-input/terminal-key-pad'
import { keyPadKeyName } from './KeyPadFace'
import { keyPadStylesSheet } from './key-pad-styles'

export type KeyPadConfirm =
  | { kind: 'remove'; number: number; run: () => void }
  | { kind: 'reset'; run: () => void }

export function keyPadConfirmContent(confirm: KeyPadConfirm, t: Translate) {
  return confirm.kind === 'remove'
    ? {
        title: t('session.terminalKeyPad.removePageTitle', 'Remove page {{number}}?', {
          number: confirm.number
        }),
        message: t(
          'session.terminalKeyPad.removePageMessage',
          'Its keys leave the pad. Commands you made stay in Your keys.'
        ),
        confirmLabel: t('session.terminalKeyPad.remove', 'Remove')
      }
    : {
        title: t('session.terminalKeyPad.resetTitle', 'Reset key pages?'),
        message: t(
          'session.terminalKeyPad.resetMessage',
          'Goes back to the fixed page and one with your own keys. Commands you made are kept.'
        ),
        confirmLabel: t('session.terminalKeyPad.reset', 'Reset')
      }
}

const save = (change: TerminalKeyPadPagesChange) =>
  void updateTerminalKeyPadPages(change).catch(() => {})

/** The switch between the pad and the toolbar, in Settings and on the pad. */
export function keyPadSwitchRow(pad: TerminalKeyPad, t: Translate) {
  const title = t('session.terminalKeyPad.enable', 'Two-row key pad')
  return (
    <ListRow
      key="keyPad"
      title={title}
      accessory={
        <MobileSwitch
          accessibilityLabel={title}
          value={pad.enabled}
          onValueChange={(enabled) => void setTerminalKeyPadEnabled(enabled).catch(() => {})}
        />
      }
    />
  )
}

/** The pad's pages in order, then Add a page and Reset; shared by Settings and the pad's sheet. */
export function keyPadPageRows({
  pad,
  customKeys,
  t,
  onConfirm
}: {
  pad: TerminalKeyPad
  customKeys: readonly CustomKey[]
  t: Translate
  onConfirm: (confirm: KeyPadConfirm) => void
}) {
  const pages = terminalKeyPadPages(pad, customKeys)
  const customById = new Map(customKeys.map((key) => [key.id, key]))
  return [
    ...pages.map((page, index) => (
      <PageRow
        key={page.id}
        page={page}
        number={index + 1}
        count={pages.length}
        summary={
          page.kind === 'fixed'
            ? t('session.terminalKeyPad.fixedPageSummary', 'Esc, Tab, Ctrl, Alt, arrows and more')
            : page.keyIds
                .flatMap((id) => {
                  const key = id === null ? null : terminalKeyPadKey(id)
                  return key ? [keyPadKeyName(key, customById, t)] : []
                })
                .join(', ') || t('session.terminalKeyPad.emptyPage', 'No keys yet')
        }
        t={t}
        onRemove={() =>
          onConfirm({
            kind: 'remove',
            number: index + 1,
            run: () => save(removeKeyPadPage(page.id))
          })
        }
      />
    )),
    pages.length < KEY_PAD_MAX_PAGES ? (
      <ListRow
        key="add"
        title={t('session.terminalKeyPad.addPage', 'Add a page')}
        accent
        onPress={() => save(addKeyPadPage)}
      />
    ) : null,
    <ListRow
      key="reset"
      title={t('session.terminalKeyPad.resetPages', 'Reset pages')}
      onPress={() =>
        onConfirm({
          kind: 'reset',
          run: () => void resetTerminalKeyPadPages().catch(() => {})
        })
      }
    />
  ]
}

function PageRow({
  page,
  number,
  count,
  summary,
  t,
  onRemove
}: {
  page: TerminalKeyPadPage
  number: number
  count: number
  summary: string
  t: Translate
  onRemove: () => void
}) {
  const styles = useThemedStyles(keyPadStylesSheet)
  const colors = useMobileColors()
  const title =
    page.kind === 'fixed'
      ? t('session.terminalKeyPad.fixedPage', 'Fixed keys')
      : t('session.terminalKeyPad.page', 'Page {{number}}', { number })
  const button = (
    Icon: LucideIcon,
    label: string,
    onPress: () => void,
    { off = false, color = colors.textSecondary } = {}
  ) => (
    <Pressable
      style={({ pressed }) => [
        styles.pageButton,
        off && styles.disabled,
        pressed && styles.pressed
      ]}
      disabled={off}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Icon size={18} color={color} strokeWidth={2} />
    </Pressable>
  )
  return (
    <ListRow
      title={title}
      subtitle={summary}
      subtitleLines={1}
      accessory={
        <View style={styles.pageButtons}>
          {button(
            ChevronUp,
            t('session.terminalKeyPad.movePageEarlier', 'Move {{page}} earlier', { page: title }),
            () => save(moveKeyPadPage(page.id, -1)),
            { off: number === 1 }
          )}
          {button(
            ChevronDown,
            t('session.terminalKeyPad.movePageLater', 'Move {{page}} later', { page: title }),
            () => save(moveKeyPadPage(page.id, 1)),
            { off: number === count }
          )}
          {page.kind === 'fixed' ? (
            <MobileSwitch
              accessibilityLabel={t('session.terminalKeyPad.showFixedPage', 'Show fixed keys')}
              value={!page.hidden || count === 1}
              // The pad always has a page: alone, the fixed one shows.
              disabled={count === 1}
              onValueChange={(shown) => save(setFixedKeyPadPageHidden(!shown))}
            />
          ) : (
            button(
              Trash2,
              t('session.terminalKeyPad.removePage', 'Remove {{page}}', { page: title }),
              onRemove,
              { color: colors.statusRed }
            )
          )}
        </View>
      }
    />
  )
}
