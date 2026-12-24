import { expect, it } from 'vitest'
import { sessionLineSize } from './session-line-meta'

it('writes MB, KB below 0.1 MB, and nothing for an unknown or empty transcript', () => {
  const mb = 1024 * 1024
  expect([3.2 * mb, 123.4 * mb, 0.1 * mb, 50 * 1024, 10].map(sessionLineSize)).toEqual([
    '3.2 MB',
    '123 MB',
    '0.1 MB',
    '50 KB',
    '1 KB'
  ])
  expect([undefined, null, 0, Number.NaN].map(sessionLineSize)).toEqual(['', '', '', ''])
})
