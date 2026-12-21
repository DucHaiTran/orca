import { useCallback, useEffect, useState } from 'react'
import { Pencil } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useFieldError } from '@/components/ui/field-error'
import { Input } from '@/components/ui/input'
import { useTranslate, type Translate } from '@/i18n/use-translate'
import { callRuntimeRpc } from '@/runtime/rpc/calls/runtime-rpc-call'
import { toRuntimeWorktreeSelector } from '@/runtime/rpc/targets/runtime-worktree-selector'
import type { gitGraphScope } from '@/lib/source-control/graph/git-graph-tab'
import { GIT_WRITE_RPC_RESPONSE_TIMEOUT_MS } from '../../../../../shared/git/commands/git-write-rpc-timeout'
import {
  gitRemoteNameProblem,
  type GitRemoteNameProblem
} from '../../../../../shared/git/graph/git-remote-name'
import type {
  GitGraphQueryResult,
  GitGraphRemote
} from '../../../../../shared/git/graph/git-graph-operation-types'

type Scope = NonNullable<ReturnType<typeof gitGraphScope>>

const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error))

function problemLine(problem: GitRemoteNameProblem, name: string, t: Translate): string {
  switch (problem) {
    case 'empty':
      return t('gitGraph.remotes.nameEmpty', 'Enter a name.')
    case 'invalid':
      return t(
        'gitGraph.remotes.nameInvalid',
        'Git can’t use “{{name}}” as a remote name. Leave out spaces and ~ ^ : ? * [ \\.',
        { name }
      )
    case 'duplicate':
      return t('gitGraph.remotes.nameTaken', 'There is already a remote named {{name}}.', { name })
  }
}

/** The repository's remotes, each renamable; git moves its tracking branches and upstreams along. */
export function GitGraphRemotesDialog({
  scope,
  onClose,
  onChanged
}: {
  scope: Scope
  onClose: () => void
  onChanged: () => void
}) {
  const t = useTranslate()
  const [remotes, setRemotes] = useState<GitGraphRemote[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const worktree = toRuntimeWorktreeSelector(scope.worktree.id)
  const load = useCallback(async () => {
    try {
      const result = await callRuntimeRpc<GitGraphQueryResult>(scope.target, 'git.graphQuery', {
        worktree,
        query: { kind: 'remotes' }
      })
      setRemotes(result.kind === 'remotes' ? result.remotes : [])
      setError(null)
    } catch (loadError) {
      setError(errorText(loadError))
    }
  }, [scope.target, worktree])
  useEffect(() => void load(), [load])
  const rename = async (name: string, newName: string) => {
    await callRuntimeRpc(
      scope.target,
      'git.graphOperation',
      { worktree, operation: { kind: 'renameRemote', name, newName } },
      { timeoutMs: GIT_WRITE_RPC_RESPONSE_TIMEOUT_MS }
    )
    setEditing(null)
    toast.success(t('gitGraph.remotes.renamed', 'Renamed to {{name}}', { name: newName }))
    onChanged()
    await load()
  }
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-lg sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t('gitGraph.remotes.title', 'Remotes')}</DialogTitle>
        </DialogHeader>
        {error ? (
          <p role="alert" className="text-xs text-destructive [overflow-wrap:anywhere]">
            {error}
          </p>
        ) : null}
        {remotes?.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            {t('gitGraph.remotes.none', 'No remotes yet')}
          </p>
        ) : null}
        <ul className="flex min-w-0 flex-col gap-1">
          {remotes?.map((remote) => (
            <li key={remote.name} className="min-w-0 rounded-md px-2 py-1.5 hover:bg-accent">
              {editing === remote.name ? (
                <RenameRemoteForm
                  name={remote.name}
                  others={remotes.map((row) => row.name).filter((name) => name !== remote.name)}
                  onCancel={() => setEditing(null)}
                  onRename={(newName) => rename(remote.name, newName)}
                />
              ) : (
                <div className="flex min-w-0 items-center gap-2">
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-sm">{remote.name}</span>
                    <span className="truncate text-xs text-muted-foreground">
                      {remote.fetchUrl}
                    </span>
                  </span>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t('gitGraph.remotes.renameNamed', 'Rename {{name}}', {
                      name: remote.name
                    })}
                    onClick={() => setEditing(remote.name)}
                  >
                    <Pencil className="size-4" />
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  )
}

function RenameRemoteForm({
  name,
  others,
  onCancel,
  onRename
}: {
  name: string
  others: readonly string[]
  onCancel: () => void
  onRename: (newName: string) => Promise<void>
}) {
  const t = useTranslate()
  const [value, setValue] = useState(name)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const field = useFieldError(error)
  const submit = async () => {
    const next = value.trim()
    if (next === name) {
      onCancel()
      return
    }
    const problem = gitRemoteNameProblem(next, others)
    if (problem) {
      setError(problemLine(problem, next, t))
      return
    }
    setBusy(true)
    try {
      await onRename(next)
    } catch (renameError) {
      setError(errorText(renameError))
      setBusy(false)
    }
  }
  return (
    <form
      className="flex flex-col gap-1.5"
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
    >
      <div className="flex items-center gap-2">
        <Input
          autoFocus
          value={value}
          disabled={busy}
          aria-label={t('gitGraph.remotes.newName', 'New name')}
          onChange={(event) => {
            setValue(event.target.value)
            setError(null)
          }}
          {...field.props}
        />
        <Button type="submit" size="sm" disabled={busy}>
          {t('gitGraph.remotes.rename', 'Rename')}
        </Button>
        <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={onCancel}>
          {t('gitGraph.remotes.cancel', 'Cancel')}
        </Button>
      </div>
      {field.hint}
    </form>
  )
}
