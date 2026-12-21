import { isTextBlock, type NativeChatMessage } from '../../native-chat-types'

/** A prompt as the user wrote it, line breaks kept, without its images. */
export function nativeChatPromptText(message: Pick<NativeChatMessage, 'blocks'>): string {
  return message.blocks
    .filter(isTextBlock)
    .map((block) => block.text)
    .join('\n\n')
    .trim()
}
