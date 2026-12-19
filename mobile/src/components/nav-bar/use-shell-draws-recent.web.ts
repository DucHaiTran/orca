import { BRIDGE_SHELL_RECENT_GRANT } from '../../mobile-web-shell/bridge/protocol/bridge-frame-fields'
import { usePageBridgeClientIfPresent } from '../../transport/connection/client-context.web'
import { useResponsiveLayout } from '../../layout/responsive-layout'

// Grants are fixed before mount; the shell draws only on a phone-width page, as ShellRecentButton does.
export function useShellDrawsRecent(): boolean {
  const client = usePageBridgeClientIfPresent()
  const { isWideLayout } = useResponsiveLayout()
  const granted =
    client?.getShellSession()?.grants.native.includes(BRIDGE_SHELL_RECENT_GRANT) === true
  return granted && !isWideLayout
}
