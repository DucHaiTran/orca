export type NativeChatContextMenuActions = {
  onPaste: () => void
  onSplitRight: () => void
  onSplitDown: () => void
  canEqualizePaneSizes: boolean
  onEqualizePaneSizes: () => void
  canExpandPane: boolean
  isPaneExpanded: boolean
  onToggleExpand: () => void
  canContinueAgentSessionInNewSession: boolean
  onContinueAgentSessionInNewSession: () => void
  onCopyAgentSessionContext: () => void
  onSetTitle: () => void
  canClearPaneTitle: boolean
  onClearPaneTitle: () => void
  onCopyTerminalId: () => void
  onCopyPaneId: () => void
  canCopyAgentSessionId: boolean
  onCopyAgentSessionId: () => void
  onShowSessionDetails: () => void
  canClosePane: boolean
  onClosePane: () => void
}

export const emptyNativeChatContextMenuActions: Omit<NativeChatContextMenuActions, 'onPaste'> = {
  onSplitRight: () => {},
  onSplitDown: () => {},
  canEqualizePaneSizes: false,
  onEqualizePaneSizes: () => {},
  canExpandPane: false,
  isPaneExpanded: false,
  onToggleExpand: () => {},
  canContinueAgentSessionInNewSession: false,
  onContinueAgentSessionInNewSession: () => {},
  onCopyAgentSessionContext: () => {},
  onSetTitle: () => {},
  canClearPaneTitle: false,
  onClearPaneTitle: () => {},
  onCopyTerminalId: () => {},
  onCopyPaneId: () => {},
  canCopyAgentSessionId: false,
  onCopyAgentSessionId: () => {},
  onShowSessionDetails: () => {},
  canClosePane: false,
  onClosePane: () => {}
}
