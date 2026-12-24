import { hostBotsKey } from '../../bots/host-bots-read'
import { mobileBotAvatarSource } from '../../bots/host-bot-row-facts'
import { MobileBotAvatar } from '../../bots/MobileBotAvatar'
import type { RecentBotLook } from './recent-relayed-status'

/** A bot's own picture; its own module so the mascot art stays out of the list's chunk. */
export default function RecentBotPicture({
  hostId,
  botId,
  name,
  look
}: {
  hostId: string
  botId: string
  name: string
  look: RecentBotLook
}) {
  const bot = {
    id: botId,
    name,
    avatar: look.avatar,
    avatarColor: look.color,
    avatarOutfit: look.outfit
  }
  return (
    <MobileBotAvatar avatar={mobileBotAvatarSource(bot, hostBotsKey(hostId))} size={24} circular />
  )
}
