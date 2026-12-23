---
name: orca-code-map
description: >-
  Map of the Orca codebase: which folder to open for each kind of work, and the right build, test and
  run command for each part. Read this first when starting to change, debug or explain Orca code
  (mobile app, host-served mobile page, desktop UI, host runtime, orcad server, CLI, pairing and
  encryption, relay, push, terminals, agent sessions, orchestration, bots, items, automations),
  before searching the repo.
---

# Orca code map

One host process (desktop or `orcad`) owns projects, terminals, agents and databases. The desktop
window, phone, browser and CLI are clients that call it by RPC. Files are small and named after what
they do, so `ls` a folder below before you grep the repo.

## Where things are

| Work on                        | Open first                                                                                                                                                                                                                                                                |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Mobile, page or shell?**     | skill `orca-mobile-page-vs-shell-ui` decides; read it before adding a button or bar                                                                                                                                                                                       |
| Mobile page the host serves    | routes `mobile/app/h/`, screens in `mobile/src/{session,host-screen,source-control,bots}`; `X.web.tsx` replaces `X.tsx` in the page; entry `mobile/web-entry/`                                                                                                            |
| Mobile shell (APK only)        | `mobile/src/mobile-web-shell/`, Kotlin in `mobile/modules/orca-mobile-web-shell/android/`                                                                                                                                                                                 |
| Mobile native screens          | `mobile/app/*.tsx`, `mobile/src/home/`; Recent: `mobile/src/navigation/recent/`; key pad: `mobile/src/terminal/`                                                                                                                                                          |
| Mobile connection              | `mobile/src/transport/{connection,relay,rpc,encryption}`; pairing UI `mobile/src/pairing/`; push `mobile/src/notifications/`                                                                                                                                              |
| Desktop UI                     | `src/renderer/src/components/<area>/`, state `src/renderer/src/store/`; bridge `src/preload/`, handlers `src/main/ipc/`                                                                                                                                                   |
| Host startup                   | desktop `src/main/startup/`, `src/main/backend/`; headless server `src/main/orcad/main.ts`                                                                                                                                                                                |
| Host runtime                   | `src/main/runtime/orca-runtime.ts` assembles the folders beside it                                                                                                                                                                                                        |
| RPC method                     | handler `src/main/runtime/rpc/methods/`, params `src/shared/rpc-contract/`; a phone may only call what `src/main/runtime/rpc/server/runtime-rpc-mobile-method-routing.ts` lists                                                                                           |
| Pairing, tokens, port 6768     | `src/main/runtime/rpc/server/` (devices and keys in its `pairing` folder), `src/shared/remote-runtime/pairing/`                                                                                                                                                           |
| End-to-end encryption          | `src/shared/remote-runtime/e2ee/`, host side `src/main/runtime/rpc/mobile/e2ee/`                                                                                                                                                                                          |
| Relay                          | host `src/main/runtime/mobile-cloud-relay/`, server `cloud/apps/relay/`, wire `cloud/packages/relay-contract/`                                                                                                                                                            |
| Push                           | host `src/main/runtime/push/`, gateway `cloud/apps/push/`                                                                                                                                                                                                                 |
| SSH, WSL, cloud VM hosts       | `src/main/ssh/`, `src/main/wsl/`, `src/main/ephemeral-vm/`                                                                                                                                                                                                                |
| CLI                            | command `src/cli/<area>/`, flags and help `src/cli/specs/`, routing `src/cli/dispatch/handler-group-manifest.ts`                                                                                                                                                          |
| Terminals that outlive the app | `src/main/daemon/` (read its `AGENTS.md`), Rust PTY host `native/orca-terminal-host/`                                                                                                                                                                                     |
| Agent list and launch          | `src/shared/agent-launch/catalog/tui-agent-config.ts`, `src/main/agent-launch/`                                                                                                                                                                                           |
| Chat sessions                  | shared: `src/main/native-chat/agent-session-wire/`, journal `src/main/native-chat/agent-session-journal/`; per agent: `src/main/claude/structured/` (Agent SDK), `src/main/codex/structured/` (app-server), `src/main/pi/rpc/` (Pi), `src/main/acp/` (the rest, over ACP) |
| Chats that outlive the app     | `src/main/provider-relay/`, `src/main/daemon/provider-relay/` (not the network relay)                                                                                                                                                                                     |
| Session history on disk        | `src/main/ai-vault/`, search `src/main/ai-vault-search/`                                                                                                                                                                                                                  |
| Orchestration                  | `src/main/runtime/orchestration/{db,mailbox,workers,federation}`, CLI `src/cli/orchestration/`, agent text `skills/orchestration/`                                                                                                                                        |
| Bots                           | `src/main/bots/`, RPC `src/main/runtime/rpc/methods/bots-*.ts`, UI `src/renderer/src/components/bots/`; Slack, GitHub, Linear: `src/main/connector-cloud/`; Telegram: `src/main/telegram/`                                                                                |
| Items                          | `src/main/bots/bot-items-*.ts`, CLI `src/cli/bots/bot-items.ts`, mobile `mobile/src/bots/items/`                                                                                                                                                                          |
| Automations                    | `src/main/automations/`, schedule rules `src/shared/automations/`, CLI `src/cli/automations/`, mobile `mobile/src/automations/`                                                                                                                                           |
| Git, worktrees                 | `src/main/git/`, `src/main/workspaces/`, `src/shared/worktree/`                                                                                                                                                                                                           |
| Saved state                    | `src/main/persistence/`, SQLite helpers `src/main/sqlite/`                                                                                                                                                                                                                |

What Harry changed from upstream, and where merges conflict: `docs/orca-harry/tinh-nang-tuy-bien.md`.

## Commands

On this PC run `source /media/EXT4_SSD/SharedDependencies/orca-build-env.sh` first, and
`export NODE_OPTIONS=--max-old-space-size=8192` for builds and typechecks.

| Part                | Check                                                                    | Build                                                                                                                  |
| ------------------- | ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| Any `src/` file     | `pnpm test <file> --maxWorkers=2`                                        |                                                                                                                        |
| Host, desktop UI    | `pnpm tc:node`, `pnpm tc:web`                                            | `pnpm build:electron-vite`                                                                                             |
| CLI                 | `pnpm tc:cli`                                                            | `ORCA_CLI_BUILD_COMPILER=bun pnpm build:cli`                                                                           |
| Mobile page         | in `mobile/`: `pnpm typecheck --compiler=bun`, `pnpm test <file>`        | from the root: `pnpm build:mobile-web`                                                                                 |
| APK                 | same as the page                                                         | in `mobile/android/`: `NODE_ENV=production ./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a --no-daemon` |
| Relay, push server  | in `cloud/`: `pnpm test`                                                 | in `cloud/`: `pnpm build`                                                                                              |
| Text shown to users | `pnpm sync:localization-catalog`, mobile `pnpm sync:mobile-localization` |                                                                                                                        |

Run: Orca Dev is `orca-dev` (port 6799), Orca Stable is `orca-stable` (6768), updated by
`orca-stable-update`. Restarting either one ends or disturbs live sessions: ask Harry first. For a
throwaway app use `ORCA_BACKGROUND_LAUNCH=1 pnpm dev`, which gives each worktree its own profile.

## Traps

- **Two versions meet on a phone.** The host's build decides the page, the APK decides the shell. A page
  fix needs a host build; a shell fix needs a new APK.
- A new RPC method that works on desktop but fails on the phone is usually missing from the mobile routing list.
- An older host ignores a flag it does not know. Anything that deletes needs a new method or a
  capability check, never a new flag on an old method.
- `mobile/android/` is generated and git-ignored: bump the version in both `mobile/app.json` and
  `mobile/android/app/build.gradle`.
- The default CLI and type check compiler may need a newer glibc than this PC has; pick `bun` as above.
- Building into the `out/` of a running host changes files it still loads. Build elsewhere, then swap.
- Page assets are capped; `build:mobile-web` fails past the cap. Import into an existing chunk.

## Read next

`AGENTS.md` (rules, checks) · `docs/agents-md-refs/` (git, cross-platform, tests) · `docs/STYLEGUIDE.md` (UI) ·
`docs/development.md` (dev profiles) · `mobile/README.md` · `cloud/README.md`
