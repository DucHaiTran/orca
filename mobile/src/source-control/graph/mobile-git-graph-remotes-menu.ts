import { Pencil, Plus, RefreshCw, Server, Trash2 } from 'lucide-react-native'
import type { GitGraphRemote } from '../../../../src/shared/git/graph/git-graph-operation-types'
import type { GitGraphMenuContext } from './mobile-git-graph-menu-context'

export async function openGitGraphRemotes(ctx: GitGraphMenuContext) {
  const { t, item, confirm, ask, show, operation, request, toast } = ctx
  const remoteNameInput = (title: string, defaultValue: string, onSubmit: (v: string) => void) =>
    ask({
      title,
      defaultValue,
      placeholder: 'origin',
      submitLabel: t('sourceControl.gitGraph.next', 'Next'),
      onSubmit
    })

  {
    let remotes: GitGraphRemote[]
    try {
      const result = await request<{ remotes?: GitGraphRemote[] }>(
        'git.graphQuery',
        { query: { kind: 'remotes' } },
        false
      )
      remotes = result?.remotes ?? []
    } catch (error) {
      toast(error instanceof Error ? error.message : String(error))
      return
    }
    const remoteMenu = (remote: GitGraphRemote) =>
      show({
        kind: 'menu',
        title: remote.name,
        subtitle: remote.fetchUrl,
        actions: [
          item({
            id: 'fetch',
            label: t('sourceControl.gitGraph.fetchAll', 'Fetch all remotes'),
            icon: RefreshCw,
            onPress: () =>
              void operation(t('sourceControl.gitGraph.fetched', 'Fetched'), {
                kind: 'fetchAll'
              })
          }),
          item({
            id: 'url',
            label: t('sourceControl.gitGraph.editUrl', 'Edit URL…'),
            icon: Pencil,
            onPress: () =>
              ask({
                title: t('sourceControl.gitGraph.editUrlTitle', 'URL of {{name}}', {
                  name: remote.name
                }),
                defaultValue: remote.fetchUrl,
                submitLabel: t('sourceControl.gitGraph.save', 'Save'),
                onSubmit: (url) =>
                  void operation(
                    t('sourceControl.gitGraph.remoteSaved', 'Saved {{name}}', {
                      name: remote.name
                    }),
                    {
                      kind: 'setRemoteUrl',
                      name: remote.name,
                      url
                    }
                  )
              })
          }),
          item({
            id: 'rename',
            label: t('sourceControl.gitGraph.renameRemote', 'Rename…'),
            icon: Pencil,
            onPress: () =>
              remoteNameInput(
                t('sourceControl.gitGraph.renameRemoteTitle', 'Rename remote'),
                remote.name,
                (newName) =>
                  void operation(
                    t('sourceControl.gitGraph.renamed', 'Renamed to {{name}}', { name: newName }),
                    {
                      kind: 'renameRemote',
                      name: remote.name,
                      newName
                    }
                  )
              )
          }),
          item({
            id: 'remove',
            label: t('sourceControl.gitGraph.removeRemote', 'Remove remote'),
            icon: Trash2,
            destructive: true,
            onPress: () =>
              confirm({
                title: t('sourceControl.gitGraph.removeRemoteTitle', 'Remove {{name}}?', {
                  name: remote.name
                }),
                message: t(
                  'sourceControl.gitGraph.removeRemoteMessage',
                  'Its remote-tracking branches are removed from this repository. The remote itself is untouched.'
                ),
                confirmLabel: t('sourceControl.gitGraph.remove', 'Remove'),
                destructive: true,
                run: () =>
                  void operation(
                    t('sourceControl.gitGraph.removed', 'Removed {{name}}', { name: remote.name }),
                    {
                      kind: 'removeRemote',
                      name: remote.name
                    }
                  )
              })
          })
        ]
      })
    show({
      kind: 'menu',
      title: t('sourceControl.gitGraph.remotes', 'Remotes'),
      subtitle:
        remotes.length === 0 ? t('sourceControl.gitGraph.noRemotes', 'No remotes yet') : undefined,
      actions: [
        ...remotes.map((remote) =>
          item({
            id: `remote:${remote.name}`,
            label: remote.name,
            hint: remote.fetchUrl,
            icon: Server,
            navigates: true,
            group: 'remotes',
            onPress: () => remoteMenu(remote)
          })
        ),
        item({
          id: 'add',
          label: t('sourceControl.gitGraph.addRemote', 'Add remote…'),
          icon: Plus,
          group: 'manage',
          onPress: () =>
            remoteNameInput(
              t('sourceControl.gitGraph.addRemoteTitle', 'New remote name'),
              remotes.length === 0 ? 'origin' : '',
              (name) =>
                ask({
                  title: t('sourceControl.gitGraph.addRemoteUrlTitle', 'URL of {{name}}', { name }),
                  placeholder: 'git@github.com:owner/repo.git',
                  submitLabel: t('sourceControl.gitGraph.addRemoteConfirm', 'Add'),
                  onSubmit: (url) =>
                    void operation(
                      t('sourceControl.gitGraph.remoteAdded', 'Added {{name}}', { name }),
                      {
                        kind: 'addRemote',
                        name,
                        url
                      }
                    )
                })
            )
        }),
        item({
          id: 'fetch',
          label: t('sourceControl.gitGraph.fetchAll', 'Fetch all remotes'),
          icon: RefreshCw,
          group: 'manage',
          onPress: () =>
            void operation(t('sourceControl.gitGraph.fetched', 'Fetched'), { kind: 'fetchAll' })
        })
      ]
    })
  }
}
