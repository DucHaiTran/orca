import { Text, View } from 'react-native'
import { FolderX } from 'lucide-react-native'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { spacing } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'
import type { Worktree } from '../workspace-list/workspace-list-types'

/** Why a listed workspace can't be opened: its folder, its project's, or the drive they are on. */
export function WorktreeMissingFolder({
  item
}: {
  item: Pick<Worktree, 'missingFolder' | 'removing'>
}) {
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  const t = useMobileTranslation()
  const missing = item.missingFolder
  if (!missing || item.removing) {
    return null
  }
  const text =
    missing === 'workspace'
      ? t('components.worktreeListRow.folderNotFound', 'Folder not found')
      : missing === 'project'
        ? t('components.worktreeListRow.projectFolderNotFound', 'Project folder not found')
        : t('components.worktreeListRow.folderUnreachable', "Folder can't be reached now")
  return (
    <View style={styles.line}>
      <FolderX size={12} color={colors.statusAmberText} />
      <Text style={styles.text} numberOfLines={1}>
        {text}
      </Text>
    </View>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: 2 },
  text: { fontSize: 12, color: colors.statusAmberText, flexShrink: 1 }
}))
