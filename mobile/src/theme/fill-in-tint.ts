import { paletteForScheme } from './mobile-theme'
import type { useMobileColors } from './use-mobile-color-scheme'

export const FILL_IN_YELLOW = paletteForScheme('dark').statusAmber

/** Yellow for what the app adds to a page from an older or original Orca; `pill` is opaque, for over an image. */
export function fillInTint(colors: ReturnType<typeof useMobileColors>) {
  // Light's own amber reads brown, so there the yellow is the fill and the mark on it is dark.
  return colors.statusAmberText === FILL_IN_YELLOW
    ? {
        color: FILL_IN_YELLOW,
        fill: `${FILL_IN_YELLOW}33`,
        pill: colors.bgRaised,
        border: `${FILL_IN_YELLOW}66`
      }
    : {
        color: colors.textPrimary,
        fill: FILL_IN_YELLOW,
        pill: FILL_IN_YELLOW,
        border: FILL_IN_YELLOW
      }
}
