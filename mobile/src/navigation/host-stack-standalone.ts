// A session opened in its host list's place (Home's agent and bot rows), so Back leaves the host instead of showing the list.
export const STANDALONE_SESSION_PARAM = 'standalone'

export function isStandaloneSessionHref(href: string): boolean {
  const [path = '', query = ''] = (href.split('#')[0] ?? '').split('?')
  return (
    /^\/h\/[^/]+\/session\//.test(path) &&
    query.split('&').includes(`${STANDALONE_SESSION_PARAM}=1`)
  )
}

/** The same target opened over its host's list instead of in its place. */
export function withoutStandalone<T extends { params: Readonly<Record<string, string>> }>(
  target: T
): T {
  if (target.params[STANDALONE_SESSION_PARAM] !== '1') {
    return target
  }
  const { [STANDALONE_SESSION_PARAM]: _standalone, ...params } = target.params
  return { ...target, params }
}
