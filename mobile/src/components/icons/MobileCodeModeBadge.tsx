import type { ReactNode } from 'react'
import { View } from 'react-native'
import { Braces } from 'lucide-react-native'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'

/** Marks a Claude chat running in code mode with a corner badge over its agent logo, as 9remote does. */
export function MobileCodeModeBadge({ size, children }: { size: number; children: ReactNode }) {
  const colors = useMobileColors()
  const t = useMobileTranslation()
  const badge = Math.max(9, Math.round(size * 0.6))
  return (
    <View
      style={{ width: size, height: size }}
      accessible
      accessibilityLabel={t('agent.codeMode', 'Code mode')}
    >
      {children}
      <View
        style={{
          position: 'absolute',
          right: -badge / 3,
          bottom: -badge / 4,
          width: badge,
          height: badge,
          borderRadius: badge / 2,
          backgroundColor: colors.accentBlue,
          borderWidth: 1,
          borderColor: colors.bgBase,
          alignItems: 'center',
          justifyContent: 'center'
        }}
      >
        <Braces size={badge * 0.65} color={colors.onAccent} strokeWidth={3} />
      </View>
    </View>
  )
}
