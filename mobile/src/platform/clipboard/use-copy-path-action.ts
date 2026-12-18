import { useCallback } from 'react'
import { FolderInput } from 'lucide-react-native'
import type { ActionSheetAction } from '../../components/sheets/ActionSheetModal'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { showToast } from '../../ui/components/Toast'
import { useClipboardWriter } from './clipboard'

/** A menu's Copy path row: the folder's absolute path on its computer, shown as the row's hint. */
export function useCopyPathAction(): (
  path: string | null | undefined,
  extra?: Partial<ActionSheetAction>
) => ActionSheetAction[] {
  const clipboard = useClipboardWriter()
  const t = useMobileTranslation()
  return useCallback(
    (path, extra = {}) =>
      path
        ? [
            {
              id: 'copyPath',
              label: t('common.copyPath', 'Copy path'),
              icon: FolderInput,
              hint: path,
              hintLines: 2,
              ...extra,
              onPress: () => {
                void clipboard.writeText(path).then(
                  () =>
                    showToast({ message: t('common.pathCopied', 'Path copied'), tone: 'success' }),
                  () => showToast({ message: t('common.copyFailed', 'Could not copy') })
                )
                extra.onPress?.()
              }
            }
          ]
        : [],
    [clipboard, t]
  )
}
