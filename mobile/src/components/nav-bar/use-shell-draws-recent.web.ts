import { BRIDGE_SHELL_RECENT_GRANT } from '../../mobile-web-shell/bridge/protocol/bridge-frame-fields'
import { usePageBridgeClientIfPresent } from '../../transport/connection/client-context.web'
import { useResponsiveLayout } from '../../layout/responsive-layout'

// Android's shell sees the page's own Recent and draws none, so the page's moves with its bar. iOS's watches
// nothing and always draws. Grants are fixed before mount; the shell draws only on a phone-width page.
export function useShellDrawsRecent(): boolean {
  const client = usePageBridgeClientIfPresent()
  const { isWideLayout } = useResponsiveLayout()
  const granted =
    client?.getShellSession()?.grants.native.includes(BRIDGE_SHELL_RECENT_GRANT) === true
  return granted && !isWideLayout && /iPhone|iPad|iPod/.test(navigator.userAgent)
}
