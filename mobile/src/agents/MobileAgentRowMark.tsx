import { MobileBotAvatar } from '../bots/MobileBotAvatar'
import { mobileBotAvatarSource } from '../bots/host-bot-row-facts'
import { hostBotsKey } from '../bots/host-bots-read'
import { MobileAgentIcon } from '../components/icons/MobileAgentIcon'
import type { AgentListSection } from './agent-list-model'
import type { AgentListRow } from './agent-list-rows'

/** Whose row it is, before its place: the bot's picture, else the agent's icon. */
export function MobileAgentRowMark(props: {
  row: AgentListRow
  footer: AgentListSection['footer']
}) {
  const { entry, hostId } = props.row
  const { agent } = entry
  if (entry.bot && props.footer === 'workspace') {
    return (
      <MobileBotAvatar
        avatar={mobileBotAvatarSource(entry.bot, hostBotsKey(hostId, entry.executionHost?.id))}
        size={13}
      />
    )
  }
  return agent.agentType ? (
    <MobileAgentIcon agentId={agent.agentType} size={13} codeMode={agent.codeMode} />
  ) : null
}
