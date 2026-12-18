import { withWorkspaceRoute } from '../../../../src/navigation/workspace-route'
import { useLocalSearchParams } from 'expo-router'
import { MobileAgentSessionHistoryPanel } from '../../../../src/agent-history/MobileAgentSessionHistoryPanel'
import { firstParam } from '../../../../src/navigation/route-param-reader'
import { useRecordRecentWorkspaceScreen } from '../../../../src/navigation/recent/recent-screens'
import { useWorkspaceExecutionHost } from '../../../../src/navigation/workspace-execution-host'
import { useMobileTranslation } from '../../../../src/i18n/use-mobile-translation'

// Render screen directly: native sibling imports a shell module that throws in browsers, and manifest imports every route.
export default withWorkspaceRoute(function MobileAgentSessionHistoryScreen() {
  const params = useLocalSearchParams<{
    hostId?: string | string[]
    worktreeId?: string | string[]
    name?: string | string[]
    origin?: string | string[]
  }>()
  const t = useMobileTranslation()
  useRecordRecentWorkspaceScreen(
    'agentHistory',
    t('recent.kind.agentHistory', 'Agent history'),
    firstParam(params.hostId),
    firstParam(params.worktreeId),
    firstParam(params.name),
    useWorkspaceExecutionHost()
  )
  return (
    <MobileAgentSessionHistoryPanel
      hostId={firstParam(params.hostId)}
      worktreeId={firstParam(params.worktreeId)}
      name={firstParam(params.name)}
      origin={firstParam(params.origin)}
    />
  )
})
