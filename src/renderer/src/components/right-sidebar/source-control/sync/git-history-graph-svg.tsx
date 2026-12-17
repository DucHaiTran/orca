import React from 'react'
import type { GitHistoryGraphColorId } from '../../../../../../shared/git/history/git-history-types'
import type { GitHistoryItemViewModel } from '../../../../../../shared/git/history/git-history-graph'
import {
  buildGitHistoryGraphDrawing,
  DESKTOP_GIT_HISTORY_GRAPH_GEOMETRY
} from '../../../../../../shared/git/history/git-history-graph-paths'

const SWIMLANE_HEIGHT = DESKTOP_GIT_HISTORY_GRAPH_GEOMETRY.rowHeight
const CIRCLE_RADIUS = DESKTOP_GIT_HISTORY_GRAPH_GEOMETRY.circleRadius
const CIRCLE_STROKE_WIDTH = DESKTOP_GIT_HISTORY_GRAPH_GEOMETRY.circleStrokeWidth

export function graphColor(color: GitHistoryGraphColorId): string {
  return `var(--${color})`
}

function GraphPath({
  d,
  color,
  strokeWidth = 1
}: {
  d: string
  color: GitHistoryGraphColorId
  strokeWidth?: number
}): React.JSX.Element {
  return (
    <path
      d={d}
      fill="none"
      stroke={graphColor(color)}
      strokeLinecap="round"
      strokeWidth={strokeWidth}
    />
  )
}

export function GitHistoryGraphSvg({
  viewModel,
  visibleWidth
}: {
  viewModel: GitHistoryItemViewModel
  visibleWidth?: number
}): React.JSX.Element {
  const { paths, cx, cy, circleColor, width, node, showCircle } = buildGitHistoryGraphDrawing(
    viewModel,
    DESKTOP_GIT_HISTORY_GRAPH_GEOMETRY,
    visibleWidth
  )
  const isBoundaryNode = node === 'boundary'
  const isMergeNode = node === 'merge'

  return (
    <svg
      aria-hidden="true"
      className="shrink-0 overflow-visible"
      width={width}
      height={SWIMLANE_HEIGHT}
      viewBox={`0 0 ${width} ${SWIMLANE_HEIGHT}`}
    >
      {paths.map((path) => (
        <GraphPath key={path.d} d={path.d} color={path.color} />
      ))}
      {showCircle && viewModel.kind === 'HEAD' && (
        <>
          <circle
            cx={cx}
            cy={cy}
            r={CIRCLE_RADIUS + 3}
            fill={graphColor(circleColor)}
            stroke="var(--background)"
            strokeWidth={CIRCLE_STROKE_WIDTH}
          />
          <circle cx={cx} cy={cy} r={CIRCLE_STROKE_WIDTH} fill="var(--background)" />
        </>
      )}
      {showCircle && isBoundaryNode && (
        <>
          <circle
            cx={cx}
            cy={cy}
            r={CIRCLE_RADIUS + 3}
            fill={graphColor(circleColor)}
            stroke="var(--background)"
            strokeWidth={CIRCLE_STROKE_WIDTH}
          />
          <circle
            cx={cx}
            cy={cy}
            r={CIRCLE_RADIUS + 1}
            fill="var(--background)"
            stroke="var(--background)"
            strokeWidth={CIRCLE_STROKE_WIDTH + 1}
          />
          <circle
            cx={cx}
            cy={cy}
            r={CIRCLE_RADIUS + 1}
            fill="none"
            stroke={graphColor(circleColor)}
            strokeDasharray="4 2"
            strokeWidth={CIRCLE_STROKE_WIDTH - 1}
          />
        </>
      )}
      {showCircle && !isBoundaryNode && viewModel.kind !== 'HEAD' && isMergeNode && (
        <>
          <circle cx={cx} cy={cy} r={CIRCLE_RADIUS + 1} fill={graphColor(circleColor)} />
          <circle cx={cx} cy={cy} r={CIRCLE_RADIUS - 1.5} fill="var(--background)" />
        </>
      )}
      {showCircle && !isBoundaryNode && viewModel.kind !== 'HEAD' && !isMergeNode && (
        <circle cx={cx} cy={cy} r={CIRCLE_RADIUS} fill={graphColor(circleColor)} />
      )}
    </svg>
  )
}
