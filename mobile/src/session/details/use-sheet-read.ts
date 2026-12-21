import { useEffect, useState } from 'react'

export type SheetRead<Result> =
  | { status: 'loading' }
  | { status: 'ready'; result: Result }
  | { status: 'failed' }

/** Reads once per open sheet; a sheet reopened for another session starts over. */
export function useSheetRead<Request, Result>(
  request: Request | null,
  read: (request: Request) => Promise<Result> | null
): SheetRead<Result> {
  const [state, setState] = useState<{ request: Request | null; read: SheetRead<Result> }>({
    request: null,
    read: { status: 'loading' }
  })
  useEffect(() => {
    if (request === null) {
      return
    }
    let current = true
    const settle = (next: SheetRead<Result>) => current && setState({ request, read: next })
    const pending = read(request)
    if (pending) {
      pending.then(
        (result) => settle({ status: 'ready', result }),
        () => settle({ status: 'failed' })
      )
    } else {
      settle({ status: 'failed' })
    }
    return () => {
      current = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the request alone starts a read; `read` is rebuilt per render.
  }, [request])
  return state.request === request ? state.read : { status: 'loading' }
}
