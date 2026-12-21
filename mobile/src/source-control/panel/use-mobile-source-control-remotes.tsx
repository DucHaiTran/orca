import { Server } from 'lucide-react-native'
import type { ActionSheetAction } from '../../components/sheets/ActionSheetModal'
import { TransientToast, useTransientToast } from '../../components/feedback/TransientToast'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import type { RpcClient } from '../../transport/rpc/rpc-client-contract'
import { useMobileGitGraphActions } from '../graph/use-mobile-git-graph-actions'

/** Source Control's Remotes… row and its sheets: Git Graph's remotes manager without the graph. */
export function useMobileSourceControlRemotes({
  client,
  worktreeId,
  onChanged
}: {
  client: RpcClient | null
  worktreeId: string
  onChanged: () => void
}) {
  const t = useMobileTranslation()
  const { message, showToast } = useTransientToast()
  const actions = useMobileGitGraphActions({
    client,
    worktreeId,
    t,
    toast: showToast,
    reload: onChanged,
    openCommit: () => {}
  })
  const action: ActionSheetAction = {
    id: 'remotes',
    label: t('sourceControl.gitGraph.remotesEllipsis', 'Remotes…'),
    icon: Server,
    closeBeforePress: true,
    disabled: !client || actions.busy,
    onPress: () => void actions.openRemotes()
  }
  return {
    action,
    dialogs: (
      <>
        {actions.dialogs}
        <TransientToast message={message} bottomInset={0} />
      </>
    )
  }
}
