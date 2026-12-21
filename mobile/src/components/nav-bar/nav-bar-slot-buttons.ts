import { Children, createElement, Fragment, isValidElement, type ReactNode } from 'react'

/** A slot's buttons one by one, looking through fragments. */
export function slotButtons(node: ReactNode): ReactNode[] {
  return Children.toArray(node).flatMap<ReactNode>((child, index) =>
    isValidElement<{ children?: ReactNode }>(child) && child.type === Fragment
      ? slotButtons(child.props.children).map((inner, at) =>
          createElement(Fragment, { key: `${index}.${at}` }, inner)
        )
      : [child]
  )
}
