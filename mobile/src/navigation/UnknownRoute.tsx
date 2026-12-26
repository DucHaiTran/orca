import { Text, View } from 'react-native'
import { Button } from '../ui/components/Button'
import { useMobileTranslation } from '../i18n/use-mobile-translation'
import { spacing, typography } from '../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../theme/themed-styles'

/** In place of the router's own error page, whose links lead nowhere in Orca. */
export function UnknownRoute({ onHome }: { onHome: () => void }) {
  const t = useMobileTranslation()
  const styles = useThemedStyles(stylesSheet)
  return (
    <View style={styles.container}>
      <Text style={styles.title}>
        {t('navigation.unknownRoute.title', 'This screen could not be opened')}
      </Text>
      <Button
        variant="primary"
        label={t('components.nativeScreenRecovery.home', 'Home')}
        onPress={onHome}
      />
    </View>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
    padding: spacing.lg,
    backgroundColor: colors.bgBase
  },
  title: {
    color: colors.textPrimary,
    fontSize: typography.titleSize,
    fontWeight: '600',
    textAlign: 'center'
  }
}))
