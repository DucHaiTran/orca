// The app's own screens draw their Recent; only a page inside the shell can hand it over.
export function useShellDrawsRecent(): boolean {
  return false
}
