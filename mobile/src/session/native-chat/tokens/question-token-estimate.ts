import {
  isImageRefBlock,
  isTextBlock,
  type NativeChatMessage
} from '../../../../../src/shared/native-chat/native-chat-types'

// Measured on Opus 5.6 with 4,000-character samples: English 0.40 and code 0.42 tokens a character, Vietnamese 0.53.
const TOKENS_PER_ASCII = 0.4
const TOKENS_PER_OTHER = 1.24

/** No provider reports a question's own tokens, so this is a guess from its characters. */
export function estimatedTokens(text: string): number {
  let other = 0
  let characters = 0
  for (const character of text) {
    characters += 1
    other += character.charCodeAt(0) > 127 ? 1 : 0
  }
  return Math.ceil((characters - other) * TOKENS_PER_ASCII + other * TOKENS_PER_OTHER)
}

export type QuestionTokens = {
  tokens: number
  /** The chat holds only the start of the text. */
  partial: boolean
  images: number
}

export function questionTokens(message: NativeChatMessage): QuestionTokens {
  let tokens = 0
  let images = 0
  for (const block of message.blocks) {
    if (isTextBlock(block)) {
      tokens += estimatedTokens(block.text)
    } else if (isImageRefBlock(block)) {
      images += 1
    }
  }
  return { tokens, partial: message.shortened === true, images }
}
