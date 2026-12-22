import type { ReactNode } from 'react'
import { Pressable, Text, View } from 'react-native'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { useThemedStyles } from '../../theme/themed-styles'
import { hostScreenStylesSheet } from '../host-screen-styles'

/** A destructive confirm inside the row menu's drawer: what happens, then Cancel and the red button. */
export function WorkspaceConfirmLayout({
  title,
  children,
  confirmLabel,
  confirmDisabled = false,
  onCancel,
  onConfirm
}: {
  title: string
  children: ReactNode
  confirmLabel: string
  confirmDisabled?: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  const styles = useThemedStyles(hostScreenStylesSheet)
  const t = useMobileTranslation()
  return (
    <View>
      <View style={styles.confirmContent}>
        <Text style={styles.confirmTitle}>{title}</Text>
        {children}
      </View>
      <View style={styles.confirmButtons}>
        <Pressable
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.confirmBtn,
            styles.confirmBtnCancel,
            pressed && styles.confirmBtnPressed
          ]}
          onPress={onCancel}
        >
          <Text style={styles.confirmBtnCancelText}>{t('common.cancel', 'Cancel')}</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          disabled={confirmDisabled}
          style={({ pressed }) => [
            styles.confirmBtn,
            styles.confirmBtnDestructive,
            (pressed || confirmDisabled) && styles.confirmBtnPressed
          ]}
          onPress={onConfirm}
        >
          <Text style={styles.confirmBtnDestructiveText}>{confirmLabel}</Text>
        </Pressable>
      </View>
    </View>
  )
}
