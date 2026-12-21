import { Linking } from 'react-native'

/** Opens a filtered link for the page. A device failure is only logged: neither caller has a reply to send. */
export function openUrlForPage(url: string): void {
  void Linking.openURL(url).catch((error: unknown) => {
    console.warn('[web-shell] could not open a URL for the page', { url, error })
  })
}
