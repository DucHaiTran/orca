import { Link2, Pencil, Plus, RefreshCw, Server, Trash2 } from 'lucide-react-native'
import type { GitGraphRemote } from '../../../../src/shared/git/graph/git-graph-operation-types'
import {
  gitRemoteNameProblem,
  type GitRemoteNameProblem
} from '../../../../src/shared/git/graph/git-remote-name'
import type { Translate } from '../../i18n/mobile-i18n'
import { GitGraphRequestError, type GitGraphMenuContext } from './mobile-git-graph-menu-context'

function remoteNameProblemLine(problem: GitRemoteNameProblem, name: string, t: Translate): string {
  switch (problem) {
    case 'empty':
      return t('sourceControl.gitGraph.remoteNameEmpty', 'Enter a name.')
    case 'invalid':
      return t(
        'sourceControl.gitGraph.remoteNameInvalid',
        'Git can’t use “{{name}}” as a remote name. Leave out spaces and ~ ^ : ? * [ \\.',
        { name }
      )
    case 'duplicate':
      return t(
        'sourceControl.gitGraph.remoteNameTaken',
        'There is already a remote named {{name}}.',
        { name }
      )
  }
}

/** What a failed rename says: git's own words, or that the computer's Orca predates renaming. */
export function remoteRenameFailureLine(error: unknown, name: string, t: Translate): string {
  const message = error instanceof Error ? error.message : String(error)
  if (error instanceof GitGraphRequestError && error.code === 'invalid_params') {
    return t(
      'sourceControl.gitGraph.renameRemoteNeedsUpdate',
      'This computer’s Orca can’t rename remotes yet. Update it, or rename with `git remote rename`.'
    )
  }
  return t('sourceControl.gitGraph.renameRemoteFailed', 'Could not rename {{name}}: {{error}}', {
    name,
    error: message
  })
}

export async function openGitGraphRemotes(ctx: GitGraphMenuContext) {
  const { t, item, confirm, ask, show, operation, perform, request, toast } = ctx
  // Asks again with the reason until the name is one git takes and no other remote has.
  const remoteNameInput = (
    spec: { title: string; submitLabel: string; others: readonly string[]; message?: string },
    defaultValue: string,
    onSubmit: (v: string) => void
  ) =>
    ask({
      title: spec.title,
      message: spec.message,
      defaultValue,
      placeholder: 'origin',
      submitLabel: spec.submitLabel,
      onSubmit: (name) => {
        const problem = gitRemoteNameProblem(name, spec.others)
        if (problem) {
          remoteNameInput(
            { ...spec, message: remoteNameProblemLine(problem, name, t) },
            name,
            onSubmit
          )
          return
        }
        onSubmit(name)
      }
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
            id: 'rename',
            label: t('sourceControl.gitGraph.renameRemoteNamed', 'Rename remote ({{name}})…', {
              name: remote.name
            }),
            icon: Pencil,
            onPress: () =>
              remoteNameInput(
                {
                  title: t('sourceControl.gitGraph.renameRemoteTitle', 'Rename remote'),
                  submitLabel: t('sourceControl.gitGraph.renameRemoteConfirm', 'Rename'),
                  others: remotes.map((other) => other.name).filter((name) => name !== remote.name)
                },
                remote.name,
                (newName) =>
                  newName !== remote.name &&
                  void perform(
                    t('sourceControl.gitGraph.renamed', 'Renamed to {{name}}', { name: newName }),
                    () =>
                      request<{ outcome?: string; message?: string }>('git.graphOperation', {
                        operation: { kind: 'renameRemote', name: remote.name, newName }
                      }).catch((error: unknown) => ({
                        outcome: 'refused',
                        message: remoteRenameFailureLine(error, remote.name, t)
                      }))
                  )
              )
          }),
          item({
            id: 'url',
            label: t('sourceControl.gitGraph.editUrl', 'Edit URL…'),
            icon: Link2,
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
              {
                title: t('sourceControl.gitGraph.addRemoteTitle', 'New remote name'),
                submitLabel: t('sourceControl.gitGraph.next', 'Next'),
                others: remotes.map((remote) => remote.name)
              },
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
