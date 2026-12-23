package expo.modules.orcamobilewebshell

/**
 * Where the page asks for a touch on its own text, in CSS px: `x,y` holds, `tap,x,y` taps. The system draws
 * selection handles and its Copy bar only for a touch, so a selection the page makes itself has neither.
 */
internal const val MOBILE_WEB_SHELL_TEXT_HOLD_OBJECT = "orcaShellTextHold"

internal class MobileWebShellTextTouch(val x: Float, val y: Float, val tap: Boolean)

internal fun mobileWebShellTextTouch(message: String?): MobileWebShellTextTouch? {
  if (message == null || message.length > 64) return null
  val tap = message.startsWith("tap,")
  val parts = message.removePrefix("tap,").split(',')
    .map { it.toFloatOrNull()?.takeIf { n -> n.isFinite() && n >= 0f } ?: return null }
  return if (parts.size == 2) MobileWebShellTextTouch(parts[0], parts[1], tap) else null
}
