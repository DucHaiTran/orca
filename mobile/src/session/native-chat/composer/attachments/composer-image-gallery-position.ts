/** The image a composer preview shows: the one picked, or after it was removed, the one now in its place. */
export function composerGalleryIndex(
  ids: readonly string[],
  shown: { readonly id: string; readonly index: number }
): number | null {
  const at = ids.indexOf(shown.id)
  if (at !== -1) {
    return at
  }
  return ids.length === 0 ? null : Math.min(shown.index, ids.length - 1)
}
