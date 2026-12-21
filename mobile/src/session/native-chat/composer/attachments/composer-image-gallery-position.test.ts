import { describe, expect, it } from 'vitest'
import { composerGalleryIndex } from './composer-image-gallery-position'

describe('composerGalleryIndex', () => {
  it('follows the shown image, and after a removal shows the one in its place', () => {
    expect(composerGalleryIndex(['a', 'b', 'c'], { id: 'b', index: 1 })).toBe(1)
    // b removed: c moves into its place.
    expect(composerGalleryIndex(['a', 'c'], { id: 'b', index: 1 })).toBe(1)
    // The last image removed: the one before it.
    expect(composerGalleryIndex(['a', 'b'], { id: 'c', index: 2 })).toBe(1)
    // Nothing left: the preview closes.
    expect(composerGalleryIndex([], { id: 'a', index: 0 })).toBeNull()
  })
})
