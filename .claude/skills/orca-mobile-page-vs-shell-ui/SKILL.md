---
name: orca-mobile-page-vs-shell-ui
description: >-
  Decide where mobile UI belongs in Orca: the web page a host serves, or the APK shell that draws
  over it. Use when adding or changing a button, bar or overlay on a mobile screen that shows a
  host-served page (computer page, session, bot chat, group room), or when such UI jumps, sits in
  the wrong place, appears twice, or covers a side bar, menu, image viewer or the keyboard.
---

# Page UI or shell UI

A host-served screen has two layers:

| Layer | Code | Ships in | Moves with the page |
|---|---|---|---|
| Page | routes `mobile/app/h/**`, `*.web.tsx`, shared `mobile/src` components | the host's `out/mobile-web`; needs a new host build | yes |
| Shell | `mobile/src/mobile-web-shell/**`, `mobile/modules/orca-mobile-web-shell/android/**` (Kotlin and the scripts it injects) | the APK; reaches every host, old ones too | no, it floats over the WebView |

Home, Feed, Bots, Sessions and Settings are native screens in the APK, not pages.

To tell which layer drew something: open the side bar. Page UI slides with the page; shell UI stays
put. The host's version decides the page, the APK's version decides the shell.

## Rules

1. **The page draws what belongs to the page.** A button on a page's bar goes in the page's `NavBar`
   (`mobile/src/components/nav-bar/NavBar.tsx`).
2. **The shell draws only what an older host's page lacks.** It is a fallback, never the first choice.
3. **Never both.** The page marks its own element and the shell looks for the mark:
   - `testID="recent-button"` (`RecentScreensButton.tsx`) is `[data-testid="recent-button"]` in the
     page. The watcher in `MobileWebShellBarRoom.kt` then reports `-1` and the shell draws nothing.
   - `use-shell-draws-recent.web.ts` is the one place a page leaves its own button out. Only iOS does,
     because nothing watches the bar there.
   - A page element that wants nothing drawn over it carries `data-orca-shell-recent="hide"`
     (`shell-recent-hide.ts`).
4. **If the shell must draw over the page:**
   - Wait until the place holds still. The watcher needs 60 ms unchanged, and 450 ms when the bar
     looks empty, since a bar still sliding in looks empty too. Do not draw at a guessed place first.
   - Hide while the bar is not in its place: side bar open, image viewer.
   - Under a menu the bar is only covered. A chat keeps the button where it was, dimmed with the bar.
   - Copy the bar's opacity and whether it takes taps.
5. **Say what the shell filled in.** Everything the shell adds because the page is from an older or
   original Orca is an entry in `SHELL_FILL_INS` (`shell-fill-ins.ts`), with a label:
   - A button or text the shell draws is yellow: `fillInTint` (`fill-in-tint.ts`), and holding a button
     opens `ShellFillInSheet`, which says why and shows the host's version. List it in `fillInIsYellow`.
   - Anything with nothing to colour (a gesture, moved page buttons, records) is told once per page
     build by `useShellFillInNotice`, in a line under the bar that takes no taps.
   - Report it from `ShellPageControls` only while it is really in use, so Edit computer > Added by the
     app stays true. The page's own controls are never yellow. iOS can't tell the page's own Recent from
     a missing one, so it marks none there.
6. **Leave room for the buttons that are really there.** `NavBar` reserves both sides for the fuller
   side, counted with `slotButtons`. Do not hard-code a width or put a wide control in `subtitle`; give
   it a line of its own, as `HostConnectionStatus` does with Reconnect.
7. **Page and app are separate JavaScript worlds.** A module store is not shared. Share a value through
   a mirrored key: `PAGE_STORAGE_EXACT_KEYS` and `NEGOTIATED_PAGE_STORAGE_KEYS`, plus
   `SHELL_PUSHED_STORAGE_KEYS` if an open page must follow changes (`page-storage-keys.ts`).

## Files

- `mobile/modules/orca-mobile-web-shell/android/.../MobileWebShellBarRoom.kt`: script that finds the free place on a page's bar.
- `mobile/src/mobile-web-shell/presentation/ShellRecentButton.tsx`, `shell-bar-slot.ts`, `use-shell-bar.ts`: what the shell draws, and when.
- `mobile/src/mobile-web-shell/presentation/ShellPageControls.tsx`: everything the shell draws over a painted page.
- `mobile/src/mobile-web-shell/presentation/shell-fill-ins.ts`, `use-shell-fill-in-notice.ts`, `ShellFillInSheet.tsx`: what the shell filled in for each host, and how it says so.
- `mobile/modules/orca-mobile-web-shell/android/.../MobileWebShellAttachments.kt`: the same idea for the image viewer.

## Examples

- `99f9ac64643`: Recent jumped while a screen opened. On Android the page went back to drawing it, and the shell waits for a still bar.
- `86e25381e1b`: a long title covered a button. The bar now reserves room by the real button count.

## Check with screenshots

Test with real taps on an emulator, once against a host serving the new page and once against an old
page. Swap only a throwaway host's `out/mobile-web`, never a running host's. The first open after a
host changes can still show the cached page, so open the screen twice.

- [ ] Open and leave the screen: several shots in the first second, nothing jumps or shows twice.
- [ ] Open the side bar: the button slides away with the page or is hidden, never over the side bar.
- [ ] Open the title menu, a bottom sheet and the image viewer.
- [ ] Show the keyboard.
- [ ] Rotate; the wide layout draws no shell button.
- [ ] Long title, 2.0 font scale, narrow screen (`wm size 720x2340`).
- [ ] Old host and new host, each with the new APK: yellow on the old one only, in light and dark; the notice shows once.
