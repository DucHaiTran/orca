import { useMemo } from 'react'
import { usePageBridgeClient } from '../transport/connection/client-context.web'
import { leavePageForHome } from './recent/use-recent-navigation.web'
import { createRefusalReporter } from './route-handoff.web'
import { UnknownRoute } from './UnknownRoute'

export function PageUnknownRoute() {
  const client = usePageBridgeClient()
  const report = useMemo(() => createRefusalReporter(), [])
  return <UnknownRoute onHome={() => leavePageForHome(client, report)} />
}
