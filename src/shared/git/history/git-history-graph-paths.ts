import type { GitHistoryGraphColorId } from './git-history-types'
import {
  getGitHistoryItemColor,
  getGitHistoryItemLaneIndex,
  type GitHistoryItemViewModel
} from './git-history-graph'

export type GitHistoryGraphGeometry = {
  laneWidth: number
  rowHeight: number
  curveRadius: number
  circleRadius: number
  circleStrokeWidth: number
}

export const DESKTOP_GIT_HISTORY_GRAPH_GEOMETRY: GitHistoryGraphGeometry = {
  laneWidth: 11,
  rowHeight: 24,
  curveRadius: 5,
  circleRadius: 3.5,
  circleStrokeWidth: 1.5
}

export type GitHistoryGraphPath = { d: string; color: GitHistoryGraphColorId }

export type GitHistoryGraphDrawing = {
  paths: GitHistoryGraphPath[]
  cx: number
  cy: number
  circleColor: GitHistoryGraphColorId
  /** Full width of every lane this row touches, before any visible-width clipping. */
  width: number
  node: 'HEAD' | 'boundary' | 'merge' | 'commit'
  showCircle: boolean
}

/** Swimlane paths for one row; `visibleWidth` drops paths entirely outside the drawn lanes. */
export function buildGitHistoryGraphDrawing(
  viewModel: GitHistoryItemViewModel,
  geometry: GitHistoryGraphGeometry,
  visibleWidth?: number
): GitHistoryGraphDrawing {
  const { laneWidth: W, rowHeight: H, curveRadius: R, circleRadius, circleStrokeWidth } = geometry
  const historyItem = viewModel.historyItem
  const inputSwimlanes = viewModel.inputSwimlanes
  const outputSwimlanes = viewModel.outputSwimlanes
  const inputIndex = inputSwimlanes.findIndex((node) => node.id === historyItem.id)
  const circleIndex = getGitHistoryItemLaneIndex(viewModel)
  const circleColor = getGitHistoryItemColor(viewModel)
  const intersects = (left: number, right: number, extent = 0.5): boolean =>
    visibleWidth === undefined || (right + extent >= 0 && left - extent <= visibleWidth)

  const paths: GitHistoryGraphPath[] = []
  let outputSwimlaneIndex = 0

  for (let index = 0; index < inputSwimlanes.length; index += 1) {
    const color = inputSwimlanes[index]!.color
    if (inputSwimlanes[index]!.id === historyItem.id) {
      if (
        index !== circleIndex &&
        intersects(W * Math.min(index, circleIndex + 1), W * (index + 1), W + 0.5)
      ) {
        paths.push({
          color,
          d: [
            `M ${W * (index + 1)} 0`,
            `A ${W} ${W} 0 0 1 ${W * index} ${H / 2}`,
            `H ${W * (circleIndex + 1)}`
          ].join(' ')
        })
      } else if (index === circleIndex && historyItem.parentIds.length > 0) {
        outputSwimlaneIndex += 1
      }
      continue
    }

    if (
      outputSwimlaneIndex < outputSwimlanes.length &&
      inputSwimlanes[index]!.id === outputSwimlanes[outputSwimlaneIndex]!.id
    ) {
      if (index === outputSwimlaneIndex && intersects(W * (index + 1), W * (index + 1))) {
        paths.push({ color, d: `M ${W * (index + 1)} 0 V ${H}` })
      } else if (
        index !== outputSwimlaneIndex &&
        intersects(
          W * Math.min(index + 1, outputSwimlaneIndex + 1),
          W * Math.max(index + 1, outputSwimlaneIndex + 1),
          R + 0.5
        )
      ) {
        paths.push({
          color,
          d: [
            `M ${W * (index + 1)} 0`,
            `V ${H / 2 - R - 1}`,
            `A ${R} ${R} 0 0 1 ${W * (index + 1) - R} ${H / 2}`,
            `H ${W * (outputSwimlaneIndex + 1) + R}`,
            `A ${R} ${R} 0 0 0 ${W * (outputSwimlaneIndex + 1)} ${H / 2 + R}`,
            `V ${H}`
          ].join(' ')
        })
      }
      outputSwimlaneIndex += 1
    }
  }

  const parentOutputIndices =
    historyItem.parentIds.length > 1 ? new Map<string, number>() : undefined
  if (parentOutputIndices) {
    for (let index = 0; index < outputSwimlanes.length; index += 1) {
      parentOutputIndices.set(outputSwimlanes[index]!.id, index)
    }
  }
  for (let index = 1; index < historyItem.parentIds.length; index += 1) {
    const parentOutputIndex = parentOutputIndices!.get(historyItem.parentIds[index]!)
    if (
      parentOutputIndex === undefined ||
      !intersects(
        W * Math.min(parentOutputIndex, circleIndex + 1),
        W * Math.max(parentOutputIndex + 1, circleIndex + 1),
        W + 0.5
      )
    ) {
      continue
    }
    paths.push({
      color: outputSwimlanes[parentOutputIndex]!.color,
      d: [
        `M ${W * parentOutputIndex} ${H / 2}`,
        `A ${W} ${W} 0 0 1 ${W * (parentOutputIndex + 1)} ${H}`,
        `M ${W * parentOutputIndex} ${H / 2}`,
        `H ${W * (circleIndex + 1)}`
      ].join(' ')
    })
  }

  const cx = W * (circleIndex + 1)
  if (inputIndex !== -1 && intersects(cx, cx)) {
    paths.push({ color: inputSwimlanes[inputIndex]!.color, d: `M ${cx} 0 V ${H / 2}` })
  }
  if (historyItem.parentIds.length > 0 && intersects(cx, cx)) {
    paths.push({ color: circleColor, d: `M ${cx} ${H / 2} V ${H}` })
  }

  const node =
    viewModel.kind === 'incoming-changes' || viewModel.kind === 'outgoing-changes'
      ? 'boundary'
      : viewModel.kind === 'HEAD'
        ? 'HEAD'
        : historyItem.parentIds.length > 1
          ? 'merge'
          : 'commit'
  const circleExtent =
    node === 'boundary' || node === 'HEAD'
      ? circleRadius + 3 + circleStrokeWidth / 2
      : node === 'merge'
        ? circleRadius + 1
        : circleRadius
  return {
    paths,
    cx,
    cy: H / 2,
    circleColor,
    width: W * (Math.max(inputSwimlanes.length, outputSwimlanes.length, 1) + 1),
    node,
    showCircle: intersects(cx, cx, circleExtent)
  }
}
