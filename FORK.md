# avmg fork notes

What the `avmg` branch changes on top of `pingdotgg/t3code` (`origin/main`), so the next upstream merge keeps it working.

Merge with `git merge origin/main` on a side branch, then fast-forward `avmg`. See everything we carry with `git diff origin/main avmg`.

## Custom features to keep

### Claude gateway usage (bitsec)

The Claude provider has a **Usage URL** setting (`usageUrl`). When Claude runs through a gateway (`ANTHROPIC_BASE_URL`), T3 calls that URL with `ANTHROPIC_AUTH_TOKEN` to read 5-hour and weekly usage. Ours points at `https://claude-admin.bitsec.dev/api/usage`. Top-level `seven_day_<model>` keys become per-model rows (for example "Fable").

- `packages/contracts/src/settings.ts` (`ClaudeSettings.usageUrl`)
- `apps/server/src/provider/claudeUsageLimits.ts` (`fetchClaudeGatewayUsage`, `withGatewayModelScoped`)
- `apps/server/src/provider/ClaudeProvider.ts` (`claudeGatewayUsageRequest`), `Drivers/ClaudeDriver.ts` (both `checkProvider` and upstream's usage-only `checkUsageLimits` read the gateway first), `Drivers/ClaudeSkills.ts`

### Usage card in thread details

The card shows the profile name in its accent colour (click to open or close the usage panel above the composer), a refresh button, and bars that fill as quota is **used**, with the reset time next to each value. Window labels are shortened (`Weekly · Fable` → `Fable`).

- `apps/web/src/components/chat/ThreadDetailsUsage.tsx`: our own layout, not upstream's collapsible per-provider groups (Dec 2026). When merging, keep ours and port upstream's API changes (the `stale` limits kind, `limitsNotice(limits, m)`, `ThreadDetailsContext` as upstream wrote it, `openUsageLimits` on usage links).
- `apps/web/src/components/usage/UsageLimits.tsx`: upstream's file plus `shortWindowLabel`.
- **Used, not left:** upstream added the `usageLimitsShowUsed` client setting (Dec 2026); we default it to `true` in `packages/contracts/src/settings.ts`. Mobile keeps upstream's default.
- `apps/web/src/components/chat/useUsageLimitsPanel.ts` (`toggle`), `ChatView.tsx` (passes `environmentId` and `onToggleLimits`)

### Usage refresh

- **Refresh button:** calls upstream's `refreshProviders` with `{ instanceId, limitsOnly: true }`, which refetches one instance's limits. Our own `usage` flag was dropped in the Dec 2026 merge.
- **Scheduler:** usage refreshes as turns start and settle (`apps/server/src/provider/usageRefreshScheduler.ts`, hooked in `orchestration-v2/ProviderEventIngestor.ts`).

### Remember last model per project

Sending a turn saves its model as the project's default for new threads. Setting `rememberLastModel`, on by default, can be turned off per project.

- `apps/web/src/lib/rememberProjectModel.ts`, `chat/useComposerSend.ts`, `settings/ProjectDefaultsSettings.tsx`, `packages/contracts/src/settings.ts`

### Global search finds threads only

`mod+shift+f` opens the command palette in a threads-only mode: threads, branches and messages, with no actions, settings or project contents.

- `apps/web/src/shortcuts/commandPaletteCommands.ts` (`ToggleThreadSearch`), `CommandPalette.tsx` (`threadsOnly`), `CommandPalette.logic.ts`

### Changes default to uncommitted work

The Changes row counts only uncommitted changes, labelled "Uncommitted". The diff panel opens on the unstaged scope, not the branch range.

- `apps/web/src/components/GitActionsControl.logic.ts` (`resolveUncommittedTotals`), `GitActionsControl.tsx`
- `apps/web/src/diffPanelStore.ts`: upstream now remembers the last-picked scope (`defaultScope`, Dec 2026); we only change its initial value and fallback to `unstaged`.

### TinyASR voice model and live dictation text

**TinyASR English + Dutch** (78 MB, CPU only) is the default voice model. It detects which of the two is spoken, and the final text checks an early guess against the whole recording. Upstream's Handy models stay selectable; without the built library the model is hidden and Parakeet is used.

- `native/tinyasr`: a cdylib around the vendored source (`vendor/tinyasr/VENDORED.md` has the commit and how to update). `vp run build:tinyasr` builds it for dev; the desktop packager builds it itself (`stageTinyAsr` in `scripts/build-desktop-artifact.ts`).
- `apps/server/src/speech/tinyasr.ts`: the model entry, its pinned files, and an adapter with the shape of `transcribe-cpp`'s model API, so `native.ts` runs it in the same worker. To add languages, add a pack to `PACKS`.
- `SpeechModelStore.ts` (models of several `files`), `SpeechService.ts`, `model.ts`, and `speechModelId`'s default in `packages/contracts/src/settings.ts`. Keep `catalog.json` as upstream generates it.
- Live text while recording: `showsLiveText` in `apps/web/src/speech/useEnvironmentSpeechInput.ts` and `ComposerDictationText` in `ComposerSpeechButton.tsx`. Upstream shows only level bars. Works with any streaming model.

### Voice cleanup rewrites more

Upstream's transcript cleanup only fixes punctuation and keeps the wording. Ours also replaces misheard words and smooths clumsy sentences, and defaults to Claude Haiku 5.5 on low effort instead of the text generation model. It is still off until the user turns it on.

- `packages/contracts/src/speech.ts` (`DEFAULT_SPEECH_POST_PROCESSING_PROMPT`) and `apps/server/src/textGeneration/TranscriptionPostProcessing.ts` (the closing reminder, which low effort needs). Run `evals/voice-cleanup` with `--provider claude` after changing either.
- `speechPostProcessingModelSelection`'s default in `packages/contracts/src/settings.ts`, and its entry in `ATOMIC_SETTINGS_KEYS` in `apps/server/src/serverSettings.ts`.
- `apps/server/src/speech/postProcessing.ts` gives up after 30 seconds; `ClaudeTextGeneration.ts` runs cleanup in one fixed folder, so dictations don't fill `~/.claude/projects`.

### Telemetry is opt-in

Product analytics (PostHog via `ingest.t3.codes`) and relay connection tracing are off unless `T3CODE_TELEMETRY_ENABLED=true`. Upstream turns both on outside CI.

- `apps/server/src/telemetry/AnalyticsService.ts` (`enabledByDefault`, `enabledAtStartup`)
- `packages/shared/src/otelEnvironment.ts` (`isRelayTracingEnabled`), plus its tests and `apps/server/src/cloud/relayTracing.test.ts`

## Dropped in favour of upstream

Don't bring these back. Upstream now does them itself.

- **Antigravity native Auto mode.** Ours was `a62e16068b` and `1caa1f5824`; upstream has its own (#39378, #39822).
- **Antigravity usage limits from the CLI keyring / macOS keychain.** Ours was `698ddc0a36` and `d49c3b334e`. Upstream keeps Google sign-ins out of the keyring and reads `antigravity-oauth-token`.
- **Antigravity usage limits altogether.** Upstream stopped reading them from Google's internal APIs (#43026), so our Antigravity usage refresh and window sorting (`sortProviderUsageWindows`) went with it.
- **Antigravity background commands that rewake the thread.** Fixed upstream (#39989, #39806, #40858, #39767).

## Building the desktop app

```sh
node scripts/build-desktop-artifact.ts --platform mac --target dir --arch arm64 --output-dir <dir>
```

Then replace `/Applications/T3 Code (Beta).app` with `<dir>/mac-arm64/T3 Code (Beta).app` (`ditto`).
