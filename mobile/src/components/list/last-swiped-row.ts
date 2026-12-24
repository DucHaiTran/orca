export type SwipeRow = { shut: () => void }

// One open row at a time: touching a row shuts the one last swiped.
let lastSwipedRow: SwipeRow | null = null

export function takeLastSwiped(row: SwipeRow): void {
  if (lastSwipedRow !== row) {
    lastSwipedRow?.shut()
    lastSwipedRow = row
  }
}

export function forgetLastSwiped(row: SwipeRow): void {
  if (lastSwipedRow === row) {
    lastSwipedRow = null
  }
}
