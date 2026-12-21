import type React from 'react'
import { Braces } from 'lucide-react'

/** Marks a Claude chat running in code mode with a corner badge over its agent logo, as 9remote does. */
export function CodeModeBadge({
  size,
  title,
  children
}: {
  size: number
  title: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <span
      className="relative inline-grid shrink-0"
      style={{ width: size, height: size }}
      title={title}
      data-code-mode=""
    >
      {children}
      <span
        aria-hidden
        className="absolute -right-[4px] -bottom-[3px] grid size-[10px] place-items-center rounded-full bg-primary text-primary-foreground ring-1 ring-background"
      >
        <Braces className="size-[7px]" strokeWidth={3} />
      </span>
    </span>
  )
}
