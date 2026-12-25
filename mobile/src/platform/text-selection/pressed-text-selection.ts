/** Marks text to read: holding it selects it. Only the page needs the mark; native text selects itself. */
export const READABLE_TEXT_PROPS = {}

export function messageTextIsSelected(): boolean {
  return false
}

export function clearMessageTextSelection(): void {}

export function subscribeMessageTextSelection(_onChange: () => void): () => void {
  return () => {}
}

export function useHeldWhileSelecting<Value>(value: Value): Value {
  return value
}
