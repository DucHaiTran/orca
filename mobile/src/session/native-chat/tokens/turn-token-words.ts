import {
  labelFromModelId,
  withoutClaudeVendor,
  withoutWindowSuffix
} from '../../../../../src/shared/agent-session/options/model-catalog/model-id-label'
import type {
  AiVaultTokenCounts,
  AiVaultTokenModel,
  AiVaultTokenUse
} from '../../../../../src/shared/ai-vault/contracts/ai-vault-turn-tokens'
import { formatContextTokenCount } from '../../../../../src/shared/native-chat/native-chat-context-usage-summary'
import type { Translate } from '../../../i18n/mobile-i18n'
import type { TurnWokenBy } from './turn-woken-by'

/** From here every call re-reads so much that a fresh or compacted session is cheaper. */
export const LONG_CONTEXT_TOKENS = 200_000
/** Agents compact by themselves soon after this share of the window. */
const NEARLY_FULL_PERCENT = 80

const SNAPSHOT_DATE = /-20\d{6}$/

function modelWords({ model, effort }: AiVaultTokenModel): string {
  const name =
    model &&
    withoutClaudeVendor(labelFromModelId(withoutWindowSuffix(model).replace(SNAPSHOT_DATE, '')))
  return [name, effort].filter(Boolean).join(' · ')
}

/** "Opus 5.6 · medium", or each in turn when it changed: "Opus 5.6 · medium → Sonnet 5.6 · high". */
export function tokenModelWords(models: readonly AiVaultTokenModel[]): string {
  return models.map(modelWords).join(' → ')
}

export const newTokens = (counts: AiVaultTokenCounts): number => counts.input + counts.cacheWrite

/** "3.2k new · 2.4k out": what was read again from the cache is far cheaper, so it is never in "new". */
export function tokenUseWords({ tokens }: Pick<AiVaultTokenUse, 'tokens'>, t: Translate): string {
  return t('chat.tokens.newAndOut', '{{new}} new · {{out}} out', {
    new: formatContextTokenCount(newTokens(tokens)),
    out: formatContextTokenCount(tokens.output)
  })
}

/** "176k / 1M (18%)", or "176k" where the agent never said how large its window is. */
export function contextReadout(
  tokens: number,
  windowTokens?: number
): { words: string; warning: 'long' | 'nearly-full' | null } {
  const percent = windowTokens ? Math.round((tokens / windowTokens) * 100) : null
  const used = formatContextTokenCount(tokens)
  return {
    // Unbroken, so a narrow screen moves it to the next line whole.
    words:
      windowTokens && percent !== null
        ? `${used} / ${formatContextTokenCount(windowTokens)} (${percent}%)`.replaceAll(
            ' ',
            '\u00a0'
          )
        : used,
    warning:
      percent !== null && percent >= NEARLY_FULL_PERCENT
        ? 'nearly-full'
        : tokens >= LONG_CONTEXT_TOKENS
          ? 'long'
          : null
  }
}

export function wokenByWords(by: TurnWokenBy, t: Translate): string {
  switch (by) {
    case 'agent':
      return t('chat.tokens.wokenByAgent', 'Not from you: agent message')
    case 'automation':
      return t('chat.tokens.wokenByAutomation', 'Not from you: scheduled run')
    case 'background':
      return t('chat.tokens.wokenByBackground', 'Not from you: background task')
    case 'orca':
      return t('chat.tokens.wokenByOrca', 'Not from you: Orca')
  }
}
