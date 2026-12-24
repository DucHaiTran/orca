/** What a bot keeps on its host. A null part is one the host could not read. */
export type BotStorage = {
  /** Every conversation in the bot's home that is not a worker's, transcripts only. */
  chats: { count: number; bytes: number } | null
  /** The sessions its Dispatches started, wherever they ran; `unsized` are ones this host has no size for. */
  workers: { count: number; bytes: number; unsized: number } | null
  /** Its home's own files: soul, memory, notes, whatever it saved there. */
  files: { count: number; bytes: number } | null
}
