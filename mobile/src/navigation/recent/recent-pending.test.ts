import { describe, expect, it } from 'vitest'
import { recentAfterClose } from './recent-pending'

describe('recentAfterClose', () => {
  it('opens the tapped computer on its own host page, escaping the id', () => {
    expect(recentAfterClose({ computer: 'ssh:dev box/2' })).toEqual({
      kind: 'host',
      href: '/h/ssh%3Adev%20box%2F2'
    })
  })

  it('keeps home jumps and screens apart from computers', () => {
    expect(recentAfterClose('agents')).toEqual({ kind: 'home', tab: 'agents' })
    const screen = { kind: 'files', hostId: 'h', targetId: 'w' } as never
    expect(recentAfterClose(screen)).toEqual({ kind: 'screen', screen })
  })
})
