import { withWorkspaceRoute } from '../../../../src/navigation/workspace-route'
import { useLocalSearchParams } from 'expo-router'
import { MobileFileExplorerPanel } from '../../../../src/files/explorer/MobileFileExplorerPanel'
import { firstParam } from '../../../../src/navigation/route-param-reader'
import { useRecordRecentWorkspaceScreen } from '../../../../src/navigation/recent/recent-screens'
import { useWorkspaceExecutionHost } from '../../../../src/navigation/workspace-execution-host'
import { useMobileTranslation } from '../../../../src/i18n/use-mobile-translation'

// Render screen directly: native sibling imports a shell module that throws in browsers, and manifest imports every route.
export default withWorkspaceRoute(function MobileFileExplorerScreen() {
  // Match native firstParam handling even though init.route.params currently guarantees strings.
  const params = useLocalSearchParams<{
    hostId?: string | string[]
    worktreeId?: string | string[]
    name?: string | string[]
  }>()
  const hostId = firstParam(params.hostId)
  const worktreeId = firstParam(params.worktreeId)
  const name = firstParam(params.name)
  const t = useMobileTranslation()
  useRecordRecentWorkspaceScreen(
    'files',
    t('recent.kind.files', 'Files'),
    hostId,
    worktreeId,
    name,
    useWorkspaceExecutionHost()
  )
  return (
    <MobileFileExplorerPanel hostId={hostId} worktreeId={worktreeId} name={name} embedded={false} />
  )
})
