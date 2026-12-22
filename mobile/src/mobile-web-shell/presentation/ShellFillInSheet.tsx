import { Text, View } from 'react-native'
import { BottomDrawer } from '../../components/bottom-drawer/BottomDrawer'
import { ListGroup, ListRow } from '../../components/list/ListGroup'
import { SheetHeader } from '../../components/nav-bar/SheetHeader'
import { useHostVersionLabel } from '../../host-descriptors/HostVersionText'
import { useRecentHostName } from '../../navigation/recent/use-recent-host-name'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { FILL_IN_YELLOW } from '../../theme/fill-in-tint'
import { radii, spacing, type } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { fillInIsYellow, shellFillInLabel, useShellFillIns } from './shell-fill-ins'

/** Why something is yellow, this computer's Orca, and all the app adds to its pages. */
export function ShellFillInSheet({
  hostId,
  visible,
  onClose
}: {
  hostId: string
  visible: boolean
  onClose: () => void
}) {
  const t = useMobileTranslation()
  const styles = useThemedStyles(stylesSheet)
  const hostName = useRecentHostName(hostId)
  const version = useHostVersionLabel(hostId)
  const used = useShellFillIns(hostId)
  return (
    <BottomDrawer visible={visible} onClose={onClose}>
      <SheetHeader
        title={t('shellFillIn.title', 'Added by the app')}
        subtitle={version ? t('shellFillIn.version', 'Orca {{version}}', { version }) : undefined}
      />
      <Text style={styles.why}>
        {t(
          'shellFillIn.why',
          'Screens of {{name}} come from its own Orca, which is an older or the original version and lacks these. The app adds them and draws its own in yellow so you can tell. They turn normal once that Orca has them.',
          { name: hostName }
        )}
      </Text>
      {used.length > 0 ? (
        <ListGroup>
          {used.map((fillIn) => (
            <ListRow
              key={fillIn}
              title={shellFillInLabel(fillIn, t)}
              leading={<View style={[styles.mark, fillInIsYellow(fillIn) && styles.yellow]} />}
            />
          ))}
        </ListGroup>
      ) : null}
    </BottomDrawer>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  why: {
    ...type.footnote,
    color: colors.textSecondary,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.lg
  },
  mark: { width: 10, height: 10, borderRadius: radii.pill, backgroundColor: colors.textMuted },
  yellow: { backgroundColor: FILL_IN_YELLOW }
}))
