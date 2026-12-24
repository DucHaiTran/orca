import { peekHosts } from '../host-catalog/host-store'

/** A page's one client answers for any host id it is asked for, always as its own computer. */
export const reachesHost = (hostId: string): boolean =>
  peekHosts()?.some((host) => host.id === hostId) === true
