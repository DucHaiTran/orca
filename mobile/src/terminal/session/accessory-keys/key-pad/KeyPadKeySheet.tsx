import { useRef, useState } from 'react'
import { Pressable, View } from 'react-native'
import { KeyedBottomDrawer } from '../../../../components/bottom-drawer/keyed-bottom-drawer'
import { ListGroup, ListRow, SectionHeader } from '../../../../components/list/ListGroup'
import { SheetHeader } from '../../../../components/nav-bar/SheetHeader'
import { spacing } from '../../../../theme/mobile-theme'
import { useThemedStyles } from '../../../../theme/themed-styles'
import { useMobileTranslation } from '../../../../i18n/use-mobile-translation'
import type { Translate } from '../../../../i18n/mobile-i18n'
import type { CustomKey } from '../../../key-input/terminal-custom-keys'
import {
  TERMINAL_KEY_PAD_GROUPS,
  terminalKeyPadKey,
  type TerminalKeyPadGroupId
} from '../../../key-input/terminal-key-pad-keys'
import {
  KEY_PAD_PAGE_KEYS,
  keyPadKeyCount,
  moveKeyToPage,
  putKeyOnPage,
  removeKeyFromPage,
  updateTerminalKeyPadPages,
  type TerminalKeyPadPage,
  type TerminalKeyPadPagesChange
} from '../../../key-input/terminal-key-pad'
import { insertKeyBeside, insertKeyOnPage } from '../../../key-input/terminal-key-pad-arrange'
import { customToolbarItemId } from '../../../key-input/terminal-toolbar-items'
import { CustomKeyModal } from '../../../shortcuts/settings/CustomKeyModal'
import { customKeyBytes } from '../../../shortcuts/settings/terminal-key-row-entries'
import { KeyPadFace, keyPadKeyName } from './KeyPadFace'
import { keyPadStylesSheet } from './key-pad-styles'

/** What is being filled: a key to replace, an empty slot, or the place right beside a key. */
export type KeyPadSlot =
  | { pageId: string; keyId: string }
  | { pageId: string; keyId: null; index: number }
  | { pageId: string; keyId: null; beside: string; side: 'before' | 'after' }

function putInSlot(slot: KeyPadSlot, id: string): TerminalKeyPadPagesChange {
  if (slot.keyId !== null) {
    return putKeyOnPage(slot.pageId, id, slot.keyId)
  }
  return 'beside' in slot
    ? insertKeyBeside(slot.pageId, id, slot.beside, slot.side)
    : insertKeyOnPage(slot.pageId, id, slot.index)
}

function slotKey(slot: KeyPadSlot): string {
  const place =
    slot.keyId ?? ('beside' in slot ? `${slot.side}:${slot.beside}` : `slot:${slot.index}`)
  return `${slot.pageId}:${place}`
}

type CustomKeyRequest = { slot: KeyPadSlot; editKey: CustomKey | null }

function groupTitle(id: TerminalKeyPadGroupId, t: Translate): string {
  return {
    actions: t('session.terminalKeyPad.groupActions', 'Actions'),
    modifiers: t('session.terminalKeyPad.groupModifiers', 'Modifiers'),
    editing: t('components.customKeyModal.editing', 'Editing'),
    arrows: t('components.customKeyModal.navigation', 'Navigation'),
    ctrl: t('session.terminalKeyPad.groupCtrl', 'Ctrl'),
    alt: t('session.terminalKeyPad.groupAlt', 'Alt'),
    function: t('components.customKeyModal.function', 'Function'),
    symbols: t('session.terminalKeyPad.groupSymbols', 'Symbols')
  }[id]
}

/** What a slot of the user's page holds: one of their keys, a new one, or any built-in key. */
export function KeyPadKeySheet({
  slot,
  pages,
  customKeys,
  onClose,
  onSlot
}: {
  slot: KeyPadSlot | null
  /** The pages as numbered on the pad. */
  pages: readonly TerminalKeyPadPage[]
  customKeys: readonly CustomKey[]
  onClose: () => void
  /** Opens another slot in this sheet's place. */
  onSlot: (slot: KeyPadSlot) => void
}) {
  const [customKey, setCustomKey] = useState<CustomKeyRequest | null>(null)
  const [customKeyOpen, setCustomKeyOpen] = useState(false)
  // The key sheet waits for this one to finish closing: iOS presents one sheet at a time.
  const nextRef = useRef<CustomKeyRequest | null>(null)
  const change = (edit: TerminalKeyPadPagesChange) => {
    onClose()
    void updateTerminalKeyPadPages(edit).catch(() => {})
  }
  const openCustomKey = (request: CustomKeyRequest) => {
    nextRef.current = request
    onClose()
  }
  return (
    <>
      <KeyedBottomDrawer
        sheet={slot}
        sheetKey={slotKey}
        onClose={onClose}
        onAfterClose={() => {
          const next = nextRef.current
          nextRef.current = null
          if (next) {
            setCustomKey(next)
            setCustomKeyOpen(true)
          }
        }}
      >
        {(shown) => (
          <KeySheetContent
            slot={shown}
            pages={pages}
            customKeys={customKeys}
            onChange={change}
            onSlot={onSlot}
            onCustomKey={(editKey) => openCustomKey({ slot: shown, editKey })}
          />
        )}
      </KeyedBottomDrawer>
      <CustomKeyModal
        visible={customKeyOpen}
        editKey={customKey?.editKey}
        onClose={() => setCustomKeyOpen(false)}
        onKeysChanged={(_keys, saved) => {
          if (customKey) {
            void updateTerminalKeyPadPages(
              putInSlot(customKey.slot, customToolbarItemId(saved.id))
            ).catch(() => {})
          }
        }}
      />
    </>
  )
}

function KeySheetContent({
  slot,
  pages,
  customKeys,
  onChange,
  onSlot,
  onCustomKey
}: {
  slot: KeyPadSlot
  pages: readonly TerminalKeyPadPage[]
  customKeys: readonly CustomKey[]
  onChange: (edit: TerminalKeyPadPagesChange) => void
  onSlot: (slot: KeyPadSlot) => void
  onCustomKey: (editKey: CustomKey | null) => void
}) {
  const styles = useThemedStyles(keyPadStylesSheet)
  const t = useMobileTranslation()
  const { pageId, keyId } = slot
  const current = pages.find((page) => page.id === pageId)
  const hasRoom = current?.kind === 'keys' && keyPadKeyCount(current.keyIds) < KEY_PAD_PAGE_KEYS
  const customById = new Map(customKeys.map((key) => [key.id, key]))
  const key = keyId === null ? null : terminalKeyPadKey(keyId)
  const editKey = key?.kind === 'custom' ? (customById.get(key.customId) ?? null) : null
  const put = (id: string) => onChange(putInSlot(slot, id))
  const otherPages = pages.flatMap((page, index) =>
    page.kind === 'keys' && page.id !== pageId && keyPadKeyCount(page.keyIds) < KEY_PAD_PAGE_KEYS
      ? [{ id: page.id, number: index + 1 }]
      : []
  )
  return (
    <>
      <SheetHeader
        title={
          key
            ? keyPadKeyName(key, customById, t)
            : 'beside' in slot
              ? t('session.terminalKeyPad.insertKeyTitle', 'Insert a key here')
              : t('session.terminalKeyPad.addKey', 'Add a key')
        }
      />
      {key && keyId !== null ? (
        <>
          <ListGroup>
            {editKey ? (
              <ListRow
                key="edit"
                title={t('session.terminalKeyPad.editKey', 'Edit this key')}
                value={customKeyBytes(editKey)}
                navigates
                onPress={() => onCustomKey(editKey)}
              />
            ) : null}
            {hasRoom ? (
              <ListRow
                key="insertBefore"
                title={t('session.terminalKeyPad.insertBefore', 'Insert a key before this one')}
                navigates
                onPress={() => onSlot({ pageId, keyId: null, beside: keyId, side: 'before' })}
              />
            ) : null}
            {hasRoom ? (
              <ListRow
                key="insertAfter"
                title={t('session.terminalKeyPad.insertAfter', 'Insert a key after this one')}
                navigates
                onPress={() => onSlot({ pageId, keyId: null, beside: keyId, side: 'after' })}
              />
            ) : null}
            {otherPages.map((page) => (
              <ListRow
                key={page.id}
                title={t('session.terminalKeyPad.moveToPage', 'Move to page {{number}}', {
                  number: page.number
                })}
                onPress={() => onChange(moveKeyToPage(pageId, page.id, keyId))}
              />
            ))}
            <ListRow
              key="remove"
              title={t('session.terminalKeyPad.removeKey', 'Remove from this page')}
              destructive
              onPress={() => onChange(removeKeyFromPage(pageId, keyId))}
            />
          </ListGroup>
          <SectionHeader title={t('session.terminalKeyPad.replaceWith', 'Replace with')} />
        </>
      ) : null}
      <ListGroup>
        <ListRow
          key="new"
          title={t('session.terminalKeyPad.newKey', 'New command, text or combo…')}
          accent
          onPress={() => onCustomKey(null)}
        />
        {customKeys.map((custom) => (
          <ListRow
            key={custom.id}
            title={custom.label}
            value={customKeyBytes(custom)}
            selected={custom.id === editKey?.id}
            onPress={() => put(customToolbarItemId(custom.id))}
          />
        ))}
      </ListGroup>
      {TERMINAL_KEY_PAD_GROUPS.map((group) => (
        <View key={group.id}>
          <SectionHeader title={groupTitle(group.id, t)} />
          <View style={styles.chips}>
            {group.keyIds.map((id) => {
              const choice = terminalKeyPadKey(id)
              return choice ? (
                <View key={id} style={styles.chipSlot}>
                  <Pressable
                    style={({ pressed }) => [
                      styles.chip,
                      id === keyId && styles.chipCurrent,
                      pressed && styles.pressed
                    ]}
                    onPress={() => put(id)}
                    accessibilityRole="button"
                    accessibilityLabel={keyPadKeyName(choice, customById, t)}
                    aria-selected={id === keyId}
                  >
                    <KeyPadFace padKey={choice} customKeys={customById} />
                  </Pressable>
                </View>
              ) : null
            })}
          </View>
        </View>
      ))}
      <View style={{ height: spacing.lg }} />
    </>
  )
}
