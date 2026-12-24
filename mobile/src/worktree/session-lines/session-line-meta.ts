/** A session line's last move as 9remote shows it: HH:MM today, a short date before. */
export function sessionLineTime(at: number, now: number, locale: string): string {
  if (!(at > 0)) {
    return ''
  }
  const when = new Date(at)
  const today = new Date(now)
  const sameDay =
    when.getFullYear() === today.getFullYear() &&
    when.getMonth() === today.getMonth() &&
    when.getDate() === today.getDate()
  return sameDay
    ? when.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', hour12: false })
    : when.toLocaleDateString(locale, { day: 'numeric', month: 'short' })
}

/** A transcript's size in MB, one decimal below 100 MB, as 9remote does; KB below 0.1 MB, nothing for none. */
export function sessionLineSize(bytes: number | null | undefined): string {
  if (!bytes || !(bytes > 0)) {
    return ''
  }
  const mb = bytes / (1024 * 1024)
  if (mb < 0.1) {
    return `${Math.ceil(bytes / 1024)} KB`
  }
  return `${mb >= 100 ? Math.round(mb) : mb.toFixed(1)} MB`
}

/** The short form of an agent's session id that 9remote's menu header shows. */
export function shortSessionId(id: string): string {
  return id.slice(0, 8)
}
