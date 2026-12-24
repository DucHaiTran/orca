import { createContext } from 'react'

/** Set by a full page whose bar is a SheetHeader, which then offers Recent as NavBar does. Drawers reset it. */
export const SheetHeaderPageContext = createContext(false)
