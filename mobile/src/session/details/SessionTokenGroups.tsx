import { ListGroup, ListRow, SectionHeader } from '../../components/list/ListGroup'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import type { RpcClient } from '../../transport/rpc/rpc-client-contract'
import { turnTokensRead } from '../native-chat/tokens/mobile-turn-tokens-read'
import {
  ContextLengthRow,
  countRows,
  ShowTokensRow,
  TokenNote,
  TokenUseGroup
} from '../native-chat/tokens/TokenUseGroups'
import type { MobileSessionSheetRequest } from './mobile-session-sheet-request'
import { useSheetRead } from './use-sheet-read'

/** What the whole session spent, and how long its context is now. */
export function SessionTokenGroups({
  client,
  request
}: {
  client: RpcClient | null
  request: Extract<MobileSessionSheetRequest, { kind: 'details' }> | null
}): React.JSX.Element {
  const t = useMobileTranslation()
  const read = useSheetRead(request, ({ args }) =>
    client ? turnTokensRead.request(client, args).then(turnTokensRead.interpret) : null
  )
  const session = read.status === 'ready' ? read.result.session : null
  if (!session) {
    return (
      <>
        <SectionHeader title={t('session.tokens.title', 'Tokens')} />
        <ListGroup>
          <ListRow
            key="none"
            title={t('session.tokens.used', 'Used so far')}
            value={
              read.status === 'loading' ? '…' : t('session.tokens.notReported', 'Not reported')
            }
          />
          <ShowTokensRow key="show" />
        </ListGroup>
      </>
    )
  }
  return (
    <>
      <TokenUseGroup title={t('session.tokens.main', 'Tokens, whole session')} use={session.main}>
        {session.compactions > 0 ? (
          <ListRow
            key="compactions"
            compactText
            title={t('session.tokens.compactions', 'Context compactions')}
            value={String(session.compactions)}
          />
        ) : null}
        {session.contextTokens ? (
          <ContextLengthRow
            key="context"
            tokens={session.contextTokens}
            windowTokens={session.contextWindowTokens}
          />
        ) : null}
      </TokenUseGroup>
      {session.subagents ? (
        <TokenUseGroup
          title={t('chat.tokens.subagents', 'Subagents: {{count}}, counted apart', {
            count: session.subagents.agents
          })}
          use={session.subagents}
        />
      ) : null}
      {session.unlisted ? (
        <>
          <SectionHeader title={t('session.tokens.unlisted', 'Compaction and small side calls')} />
          <ListGroup>{countRows(session.unlisted, t, true)}</ListGroup>
          <TokenNote>
            {t(
              'session.tokens.unlistedNote',
              'Estimated from the agent’s running total; not in the figures above.'
            )}
          </TokenNote>
        </>
      ) : null}
      <SectionHeader title={t('chat.tokens.setting', 'Setting')} />
      <ListGroup>
        <ShowTokensRow />
      </ListGroup>
    </>
  )
}
