import { asRecord } from '../../../ai-vault/parsing/session-record-fields'
import { AgentSessionPreSpawnError } from '../../../native-chat/agent-session-wire/providers/structured-agent-session-adapter-errors'
import type { ClaudeStructuredSdkOptions } from './claude-structured-launch-types'

const CODE_MODE_ENV = { CLAUDE_CODE_EXPERIMENTAL_CODE_MODE: '1' }

function configuredSettings(value: string): Record<string, unknown> {
  try {
    const parsed = asRecord(JSON.parse(value))
    if (parsed) {
      return parsed
    }
  } catch {
    // A settings file path, which cannot carry one chat's mode.
  }
  throw new AgentSessionPreSpawnError(
    new Error("Code mode can't start while Claude's arguments pass a --settings file.")
  )
}

/** Claude reads the switch from its settings only; the same variable in its environment is ignored. */
export function withClaudeCodeModeSettings(
  codeMode: boolean,
  options: ClaudeStructuredSdkOptions
): ClaudeStructuredSdkOptions {
  if (!codeMode) {
    return options
  }
  const { settings: configured, ...extraArgs } = options.extraArgs ?? {}
  const base =
    typeof configured === 'string'
      ? configuredSettings(configured)
      : typeof options.settings === 'object'
        ? options.settings
        : {}
  const settings = { ...base, env: { ...asRecord(base.env), ...CODE_MODE_ENV } }
  return typeof configured === 'string'
    ? { ...options, extraArgs: { ...extraArgs, settings: JSON.stringify(settings) } }
    : // Only the command line is known to carry the switch to the Claude versions tested with it.
      { ...options, settings, settingsDelivery: 'argv' }
}

/** Whether these SDK options start Claude in code mode, wherever their settings come from. */
export function claudeOptionsCodeMode(
  options: Pick<ClaudeStructuredSdkOptions, 'settings' | 'extraArgs'>
): boolean {
  const configured = options.extraArgs?.settings
  let settings: unknown = options.settings
  if (typeof configured === 'string') {
    try {
      settings = JSON.parse(configured)
    } catch {
      return false
    }
  }
  const env = asRecord(asRecord(settings)?.env)
  return (
    env?.CLAUDE_CODE_EXPERIMENTAL_CODE_MODE === CODE_MODE_ENV.CLAUDE_CODE_EXPERIMENTAL_CODE_MODE
  )
}
