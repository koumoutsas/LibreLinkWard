# LibreLinkWard progress

Plan: `~/.claude/plans/there-is-a-github-magical-fiddle.md`. Repo: github.com/koumoutsas/LibreLinkWard (fork of Crazy-Marvin/LibreLinkUpDesktop), working branch `multi-patient`.
Workflow: commit and push after each finished piece of work; update this file.

## Done
- [x] Step 1: fork, rename (package/productName/appId `io.github.koumoutsas.librelinkward`), NOTICE, CHANGES.md, README disclaimer + acknowledgements, removed Snap/Flathub/Store packaging, baseline build + smoke test green.

- [x] Step 2: `src/shared/linkup/` (typed `LinkUpClient` with regional redirect, 401 re-login, all connections, graphData; `Poller` with per-tick fan-out, rate-limit stop, exponential backoff). 15 tests green. `renderer/lib/linkup.ts` is now a thin adapter. Not yet wired into the main process: that needs credentials in main (safeStorage), done in step 3.

- [x] Step 3: `src/shared/stores/` (zustand vanilla `patientStore`: per-patient latest/12h deduped history/status/lastUpdated; `alarmStore`: per-patient overrides over sensor-target defaults, snooze). Main: `credentialStore.ts` (safeStorage, refuses plaintext), `pollingService.ts` (login check, Poller -> patientStore, halts on auth errors), `pollingHandler.ts` (IPC `linkup:sign-in`, `linkup:get-state`, `alarms:get/set`; pushes `linkup:state`, `alarms:changed`; alarm overrides persisted to `userData/alarms.json`; `logout` signs out). Started in `whenReady`, stopped on `before-quit`. login.tsx now also invokes `linkup:sign-in`. 34 tests green, main bundle builds.

- [x] Step 4 (UI, alarm banner deferred to step 5): renderer consumes `linkup:state` / `alarms:*` IPC (`hooks/usePatients`, `hooks/useAlarmConfig`). Dashboard is a patient card grid (value, trend, level colour from per-patient thresholds, 3h sparkline with hover tooltip, "x min ago", connection-problem flag). `/patients/:id` detail page with Recharts graph (3/6/12h, target band, tooltip value+unit+time). `/settings/patients/:id` per-patient alarm settings (thresholds in the user's unit, stored in mg/dL; signal loss; sound; reset via new `alarms:reset` IPC); `settings/alert` lists patients and no longer has the global threshold override. Pure helpers in `renderer/lib/glucose.ts`. 51 tests green, renderer bundle builds.

- [x] Step 5: `src/shared/alarms/evaluateAlarms.ts` (pure engine: urgent-low/low/high/urgent-high + signal-loss, 5 mg/dL hysteresis, 5 min repeat, acknowledge, escalation re-notifies, snooze suppresses). Main `alarmService.ts` runs it per patient on store changes + 30 s timer (per-patient `resolveAlarmConfig` + snooze), pushes `alarms:active` / `alarms:notify`; IPC `alarms:get-active`, `alarms:acknowledge`, `alarms:snooze`, `alarms:clear-snooze`. Renderer `AlarmBanner` (dashboard + patient page) names the patient with Acknowledge / Snooze 15/30/60m, and on notify reuses `trigger-warning-alerts` (bring to front/flash from `alertStore`) and `AudioManager` sound. 72 tests green, both bundles build.

- [x] Step 6: `src/main/nightscout/` (`payload.ts` sgv entry + SHA1 api-secret + trend mapping; `client.ts` API v1 test/latest/upload with injectable http; `configStore.ts` per-patient config encrypted via safeStorage, `nightscout.bin`; `uploader.ts` watches patientStore, resumes after Nightscout's newest entry (dedupe), serialises per patient, exponential backoff retry from the same watermark, re-syncs when URL/secret change). IPC `nightscout:get` (secret never returned, only `hasSecret`), `nightscout:set`, `nightscout:test`; push `nightscout:changed`. UI: `NightscoutSettings` card on the per-patient settings page (off by default, test button, last upload / error). 83 tests green, both bundles build.

- [x] Step 7: `src/__tests__/integration.test.ts` drives sign-in -> polling -> patient store -> alarm service -> Nightscout uploader against real HTTP mock servers (`src/__tests__/helpers/mockServers.ts`, plain node `http`, no new deps): 3 patients with per-patient alarms, bad password, 401 re-login, Nightscout dedupe/no duplicates, outage retry, wrong secret. Coverage gate in the jest config (90/80/90/90 global over shared + main logic + glucose helpers; currently ~97/86/97/98), `npm run test:coverage`. RTL tests for the dashboard and graph tooltip already existed (step 4). Playwright e2e smoke (`e2e/smoke.spec.ts`, `npm run package:dir` then `npm run test:e2e`) launches the packaged app and checks the login screen. 89 jest tests + 1 e2e green.

- [x] Step 8 (CI): fixed all 7 `tsc` errors (`src/main/electron-augment.d.ts` for `isPrimary`, typed `this` in main.ts, toggle-switch prop types, tray `destroyed` cast); `npm run typecheck`. New `.github/workflows/ci.yml`: ubuntu/macos/windows matrix running typecheck, lint (advisory), `test:coverage` (gate), then `package:dir` + Playwright smoke (Linux e2e non-blocking, uses xvfb + `--no-sandbox`). Removed Codacy workflow (needs upstream token), README badges now point at this fork. Release workflow (`build-and-release.yml`) already builds dmg arm64/x64, msi/nsis, AppImage/deb on tags; mac notarization hook skips unless `APPLE_ID`/`APPLE_ID_PASS` secrets exist. Not yet verified on GitHub runners: see Known issues.

- Self-hosted macOS runner: `~/actions-runner-librelinkward` (label `librelinkward-mac`, launchd service `actions.runner.koumoutsas-LibreLinkWard.macbook-mac` (LaunchAgent, starts at login; stop with `./svc.sh stop`)). `ci.yml` uses it for the macOS legs on `push` only; PRs use hosted runners. If it is offline (e.g. not logged in), macOS jobs on push queue.

- [x] Step 9 (docs): README rewritten (features, setup, usage, alarms, Nightscout, build matrix), root `CONTRIBUTING.md`, `PRIVACY.md`, CHANGES.md updated; removed upstream Flathub docs and `.github/CONTRIBUTING.md`. All 9 plan steps done; remaining: manual verification (real LibreLinkUp account, local Nightscout, installing the artifacts).

- [x] Dependency audit: removed unused `@diakem/libre-link-up-api-client` (old axios 0.27), `npm audit fix` (no --force). `npm audit --omit=dev`: 11 -> 0 after upgrading react-router-dom to v7 (no code changes needed; jest `setupFiles` polyfills TextEncoder for jsdom). Remaining ~31 total are dev/build tooling. Typecheck, 89 tests, build and e2e green.

- [x] Tooling upgrade: electron 34 -> 45, electron-builder 25 -> 26, @electron/rebuild 4, @electron/packager 20 (clears the critical `tar` finding and the Electron advisories). electron-builder 26 needs `linux.desktop.entry` (schema change). Full `npm audit`: 29 -> 14 (12 moderate, 2 high: `brace-expansion` fixable by plain `npm audit fix`, `serialize-javascript` via webpack css-minimizer, build-time). Typecheck, 89 tests, build, packaged e2e green locally; CI to confirm dmg/msi/nsis/AppImage/deb.

- [x] Vulnerabilities cleared: `npm audit` = 0 (full tree). Changes: `npm audit fix`, css-minimizer-webpack-plugin 8, webpack-dev-server 6 (removed the redundant manual client/HMR entries from `webpack.config.renderer.dev.ts`; `hot: true` injects them), npm `overrides` forcing postcss-selector-parser ^7.1.6 (Tailwind 3 stays; utilities verified in the bundle). Toolchain now needs **Node >= 22.15** (README and all workflows bumped from 20).
- **TODO: CI matrix is temporarily macOS-only** (`ci.yml`, both jobs) while verifying the upgrade; restore `ubuntu-latest, windows-latest`, and check dmg/msi/nsis/AppImage/deb via a tag/release build.

- [x] Multiple logins ("views"): the operator enters each patient's own LibreLinkUp credentials (no follower account needed). `CredentialStore` holds a list (`loadAll/saveAll`, reads the old single-login file), `PollingService` runs one poller per login (`signIn` always adds a new view with a random id, `removeAccount`, per-login `auth-error`), `patientStore` tags patients with `accountId` so one login refreshing never drops another's patients. IPC `linkup:remove-account`; `linkup:get-state` now includes `accounts` (no passwords). UI: "Add patient" form on the dashboard, one section per login stacked vertically, 6 h graph per view, Remove button. README setup text corrected (an earlier version wrongly described a follower-account setup). 100 tests green.

- [x] Nightscout as a reading source: `nightscout/source.ts` adapts a site to the Poller's `getConnections`/`getGraph` (one patient per site, last 12 h of sgv, 401/403 -> auth error, 429 -> rate-limit); `NightscoutClient.entriesSince`, secret optional; `StoredAccount` is now LibreLinkUp or Nightscout (`kind`); `PollingService.addNightscout` + IPC `linkup:add-nightscout`; Add patient form has a source switch. 109 tests green.

- [x] Data recording (client + storage). Plan: `~/.claude/plans/i-want-to-keep-nifty-heron-of-f37f8024-330c-414f-b310-a9c07392a9f6.md`.
  - **Client** (`src/main/recording/`):
    - per-patient config blob, encrypted in `recording.bin`, off by default;
    - `Recorder` with a per-patient watermark and a persisted outbox in `recording-state.json`;
    - sends with Firehose `PutRecordBatch`;
    - `origin` is `latest` or `graph`;
    - turning recording on starts fresh, and turning it off drops the queue.
  - **IPC:** `recording:get/set-blob/set-enabled/test/clear`.
  - **UI:**
    - `PatientRecordingSettings` under each patient in Settings > Accounts, with the sid and a Copy button;
    - "● REC" on dashboard cards.
  - **Storage** (`infra/`, its own CDK package and tests):
    - S3 Tables Iceberg table `librelinkward.readings` with identifier fields `(sid, t, origin)`;
    - a Direct PUT Firehose stream, every record an `update`;
    - one IAM user and key per (install, sid) pair, with its blob in Secrets Manager (`scripts/blob.sh`);
    - an optional read-only analytics role;
    - a custom resource that enables the `s3tablescatalog` integration in IAM mode.
  - **Docs:** `docs/storage-schema.md` (the contract) and `docs/recording-setup.md`.
  - **Deployed** 2026-11-21 to account 290130028274, eu-central-1 (stack `LibreLinkWardStorage`). Always deploy with `AWS_REGION=eu-central-1`; the local default Region is us-east-1.
    - Verified end to end with a temporary pair:
      - the test pair's key was accepted;
      - 7 records from two installs became 4 rows, one per `(sid, t, origin)`;
      - the error bucket stayed empty.
    - The test rows, the test pair and the temporary Athena workgroup were then removed.
    - `home-macbook` was first issued as a CDK pair, then moved to the admin API on 2026-11-21. `infra/pairs.local.json` (gitignored) is now empty and every pair comes from the API.

- [x] Pairs admin API (`infra/lambda/pairs.ts`, `infra/scripts/pairs.ts`).
  - **Endpoints:** API Gateway HTTP API with IAM auth: `POST`, `GET` and `DELETE /pairs`.
  - **Registry:** the pairs' IAM users, under path `/librelinkward/pairs/` and named `llw-pair-<install>-<sha256(sid)[0:12]>`, with tags for install, sid and created-by. No database.
  - **Guardrail:** a permissions boundary that only allows writing to the stream; `CreateUser` and `PutUserPolicy` require it.
  - **Configs** are returned once and never stored.
  - **Deployed** to eu-central-1 and checked live:
    - an unsigned call gets 403;
    - create works, and the new key works after about 10 s;
    - a duplicate gets 409;
    - list works;
    - revoke works, and AWS refuses the revoked key after about 240 s;
    - a second revoke gets 404.
  - **CDK pairs:** the `pairs.local.json` path still works, but no pairs use it.

- [x] Backfill imports (data layer only). Deployed 2026-11-21.
  - **Format:** a Glooko "Export to CSV" zip, which carries both LibreView CGM data (15 min) and the Omnipod DASH PDM data.
  - **Code:** parser `infra/lib/imports/glooko.ts`, Lambda `infra/lambda/import.ts`, CLI `infra/scripts/import.ts`.
  - **Flow:** the CLI uploads to the `Imports` bucket under `raw/glooko/<sha16>.zip` with sid and tz metadata. An S3 trigger starts the function, which sends rows to Firehose and writes `results/<id>.json`.
  - **CGM:** goes to `readings` with `origin = 'import'` and `install = 'import:<id>'`. The readings table schema is unchanged, because editing the CfnTable schema risks replacing the table.
  - **Everything else:** goes to the new `therapy_events` table, upserted on `(sid, t, kind, subtype)`, through its own `TherapyEvents` stream.
  - **Existing resources:** synth was compared before and after; `ReadingsTable`, `Readings` and every other existing resource are byte-identical, and the change only adds resources.
  - **Checked** on the real 2026-11-01..14 export: 1285 CGM points and 143 events, with no warnings.
  - **Imported for real** (import `90756b3e18b32b0d`). The counts in Athena matched. Re-importing left the counts unchanged and only refreshed `imported_at`. The error bucket is empty.
  - **Zip reader:** `lib/imports/zip.ts` (zlib) replaces fflate. Glooko writes ZIP64 per-entry sizes without a ZIP64 end record, which fflate reads as 4 GB per file, and that fails in Lambda.
  - **Drop folder:** an S3 `inbox/<format>/<sid>/<IANA zone>/` drop folder was tried and then removed (2026-11-21). Taking the zone from the path was error-prone: an extra folder could silently become part of a Nightscout sid. The CLI is the only import path.
  - **Possible later:** an import API that sets the sid, lets you pick a time zone and uploads a local file, for example through a pre-signed POST. It would check the sid and zone before the upload.

## Known issues / notes
- S3 Tables cost (2026-12-11): AWS Cost Anomaly Detection flagged S3 at about $0.03/day, driven by `Tables-MonitoredObjects` growing daily (267 to 642 objects in 10 days). Fix deployed: Firehose buffer 300 s/5 MB to 900 s/64 MB (rows land in about 15 min), table snapshots kept 24 h instead of 120 h, unreferenced files removed after 1 day instead of 3. Check `Tables-MonitoredObjects` in Cost Explorer around 2026-12-14; it should level off.
- Nightscout: uploads only what is in the 12 h in-memory history, so an outage longer than that loses readings; API v3 not evaluated; labels hardcoded English; logout keeps Nightscout configs.
- Old `useGlucoseAlerts` hook is now dead code (superseded by the alarm engine); `alertStore` still holds the bring-to-front/flash/sound toggles. Snooze applies to all kinds incl. urgent low (no bypass). Alarm sound/flash is triggered by the renderer, so a renderer window must exist (hidden-to-tray is fine). Tray number follows a patient only when exactly one is shared. Overlay/compact window mode UI was dropped from the dashboard.
- Settings labels added in step 4 are hardcoded English (not in i18n files yet).
- Renderer still holds its own auth token (login gating) alongside main's credentials; only the first login (login page) sets it.
- Store keys are `viewKey(accountId, patientId)` = `<loginId>~<patientId>`: the same patient through two logins (or the same credentials added twice, for testing) is two independent views, each with its own alarms/snooze/Nightscout, so a duplicate raises duplicate alarms and uploads. Existing alarm/Nightscout overrides saved with raw patient ids from before this change no longer match.
- Tray number follows a patient only when exactly one patient is shown.
- `npm install --legacy-peer-deps` required.
- ts-jest runs transpile-only; typecheck is `npm run typecheck` (uses `--skipLibCheck` because nested @types/react duplicates break lib checking).
- `npm run lint` needs `ESLINT_USE_FLAT_CONFIG=false` (ESLint 9 vs eslintrc) and reports ~153 inherited errors; CI lint is advisory.
- Alarm snoozes are in-memory only (not persisted) by design.
- Patient history is in-memory only; rebuilt from graphData on each poll.
- Release workflow has no signing certs for mac/win (unsigned builds); Weblate/Snyk badges removed.

## Next
- [x] CI verified green on all 3 OSes (check + e2e), run 39985031210.
- Remaining: manual verification (real multi-patient account, local Nightscout, install the artifacts).
- e2e only covers launch + login screen: logging in against the mock needs a base-URL override in `getBaseUrl` (both renderer and main use it), deliberately not added to production code. Unpackaged Electron looks for a dev-only preload, so e2e must use the packaged app. Electron binary may need `node node_modules/electron/install.js` locally.
