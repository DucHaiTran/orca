import { expect, it } from 'vitest'
import { sourceControlHubBack } from './source-control-hub-back'

it('goes back to Source Control only from a page opened there', () => {
  expect(sourceControlHubBack('graph', true)).toBe('leave')
  expect(sourceControlHubBack('graph', false)).toBe('hub')
  expect(sourceControlHubBack('commits', true)).toBe('hub')
  expect(sourceControlHubBack(null, true)).toBeNull()
})
