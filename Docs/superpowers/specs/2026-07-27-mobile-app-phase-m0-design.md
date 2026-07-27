# ProcureMaster Mobile — Phase M0 Design (Scaffold & Auth)

## Context

ProcureMaster's web app (Next.js 14, deployed to Vercel) is complete and live in production. We're extending it with a React Native (Expo) mobile app targeting iOS and Android, living at `/mobile` in the same repository, sharing the same production Supabase project, the same Gemini-backed API routes, and the shared TypeScript types in `src/types/`. This is entirely new scope — no mobile phase existed in the original Implementation Plan, and **no backend changes are in scope**: mobile is purely a new client consuming the ~40 existing API routes.

Full feature parity is the eventual goal, decomposed into phases mirroring the web build's phase-by-phase discipline (M0–M7, see below). This document specs **only Phase M0** — the foundation every later phase builds on. Later phases get their own design pass when we reach them.

**Decisions already made with the user:**
- Notifications: polling only (same 30s-interval pattern as web), no native push in v1 — avoids any backend change.
- Vendor portal: deferred to its own later phase (M6); M0–M5 cover internal roles only (procurement_manager, department_head, finance_approver).

## Full phase roadmap (for context; only M0 is specced here)

| Phase | Content |
|---|---|
| M0 | Scaffold, auth, role-based routing shell |
| M1 | Navigation shell, dashboard, notifications, search |
| M2 | Requirements, Pipeline/RFPs |
| M3 | AI processing UX, report viewing/sharing |
| M4 | Approvals, Contracts, Activity log |
| M5 | Settings, Account |
| M6 | Vendor portal |
| M7 | Polish, EAS Build, store submission |

## Phase M0 Scope

**In scope:**
- Expo project scaffolded at `/mobile`, running in Expo Go for iterative dev (no EAS/native build needed yet)
- Expo Router, NativeWind, TypeScript strict
- Supabase client with persisted session (AsyncStorage)
- Shared types wired in from the root `src/types/`
- Auth screens: login, signup, reset-password (request), reset-password (confirm), onboarding
- Role/user_type decoding and a routing shell that sends internal users into a placeholder authenticated area and vendor accounts to a "not yet available on mobile" screen
- A minimal set of styled primitives needed for the auth screens (Button, TextInput, Card, ErrorText)
- Dev vs. prod environment config

**Explicitly out of scope for M0** (later phases): dashboard content, pipeline/RFPs, requirements, approvals, contracts, AI processing UI, reports, settings, vendor portal, push notifications, EAS builds, store submission.

## Architecture

### Directory structure

```
/mobile
  app/                          # Expo Router
    (auth)/
      login.tsx
      signup.tsx
      reset-password.tsx
      reset-password-confirm.tsx
      onboarding.tsx
    (app)/
      _layout.tsx                # placeholder authenticated shell (M1 builds this out)
      index.tsx                  # temporary "you're in" placeholder screen
    vendor-unavailable.tsx        # vendor accounts land here for now
    _layout.tsx                   # root layout: loads session, routes to (auth) vs (app) vs vendor-unavailable
  src/
    lib/
      supabase/
        client.ts                 # createClient() with AsyncStorage session adapter
        jwt.ts                    # re-export of decodeAppMetadata (ported from web, no DOM deps)
      auth/
        auth-provider.tsx         # session context, mirrors web's auth-provider.tsx intent
    components/
      ui/
        button.tsx
        text-input.tsx
        card.tsx
        error-text.tsx
  app.config.ts                   # env wiring (EXPO_PUBLIC_* vars)
  tailwind.config.ts              # NativeWind, color tokens ported from root tailwind.config.ts
  global.css                      # NativeWind base import
  babel.config.js
  tsconfig.json                   # extends expo/tsconfig.base, includes ../src/types via a path alias
  package.json                    # independent from root package.json — own node_modules
```

### Type sharing

`/mobile` gets its own `package.json`/`node_modules` (not an npm workspace — see rationale below) and imports the two shared files with **type-only** relative imports:

```ts
import type { Database } from '../../src/types/database'
import type { Tables, UserRole, AppMetadata } from '../../src/types'
```

Because these are `import type` (erased at compile time), Metro never needs to bundle or resolve them at runtime — only `tsc` needs to find them, and TypeScript resolves relative paths regardless of `rootDir`/`include` boundaries. No monorepo tooling, no Metro `watchFolders` config, no symlinks required.

**Why not npm/pnpm workspaces:** Expo SDK pins specific React/React Native versions that can differ from the web app's React 18.3.1. Hoisting both under one workspace root risks version conflicts — a known source of pain in Expo+monorepo setups. Since the *only* thing we need to share is two type-only files, workspaces would add tooling complexity for no real benefit. If a genuine shared *runtime* package emerges later (e.g. a hand-written domain-types or API-client layer used by both apps), we can revisit.

`decodeAppMetadata` (currently in `src/lib/supabase/jwt.ts` on web) has no DOM dependency — it's a JWT payload base64-decode — so it's ported (copied, not imported across the boundary, since it's runtime code) into `mobile/src/lib/supabase/jwt.ts` verbatim.

### Auth & session

- `mobile/src/lib/supabase/client.ts`: `createClient<Database>(url, anonKey, { auth: { storage: AsyncStorageAdapter, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false } })` — the standard Expo+Supabase pattern (`@react-native-async-storage/async-storage` for the adapter).
- `mobile/src/lib/auth/auth-provider.tsx`: a context provider that calls `supabase.auth.getSession()` on mount, subscribes to `onAuthStateChange`, and exposes `{ session, appMetadata, loading }` — `appMetadata` computed via `decodeAppMetadata(session.access_token)`, same as web.
- Root `app/_layout.tsx` reads this context and redirects: no session → `(auth)/login`; session + `appMetadata.user_type === 'vendor'` → `/vendor-unavailable`; session + internal → `(app)`.
- Auth screens call `supabase.auth.signInWithPassword` / `signUp` / `resetPasswordForEmail` directly against Supabase (no API route needed for these — same as how web's login/signup forms call Supabase client-side) — **except** `onboarding`, which on web goes through `POST /api/auth/onboarding/complete` (creates the org + profile in one transaction); mobile calls that same endpoint.
- Production Supabase requires email confirmation (already true for web) — the mobile signup flow surfaces the same "check your email" state.

### Environment config

Mirrors the web app's `.env.local` / `.env.production.local` split:

- `mobile/.env` (gitignored) — points at **local Supabase** for day-to-day development, consistent with how web dev works.
- `mobile/.env.production` (gitignored) — points at the **hosted prod** project, used for EAS builds in M7.
- `app.config.ts` reads via `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_ANON_KEY` (the `EXPO_PUBLIC_` prefix is required for a var to be inlined client-side by Expo's bundler, same idea as Next's `NEXT_PUBLIC_`).

**Known nuance to solve during implementation, not design:** `127.0.0.1:54321` (local Supabase) is only reachable as-is from an iOS Simulator on the same Mac/PC. Android emulator needs `10.0.2.2:54321`; a physical device needs the host machine's LAN IP. We'll handle this with a small helper that picks the right host per platform/dev-mode rather than hardcoding one value — exact mechanism decided when M0 is implemented, not blocking this design.

### Styling

NativeWind, configured with the **exact same HSL color tokens** as `src/app/globals.css` (light + dark), so the mobile palette matches the web app's Content Guidelines rather than drifting:

```
primary: 225 73% 47% (light) / 217 91% 60% (dark)
background: 0 0% 100% (light) / 222 47% 5% (dark)
destructive: 0 72% 51% (light) / 0 63% 55% (dark)
... (full set ported 1:1 from globals.css)
```

M0 builds only the primitives the auth screens need: `Button`, `TextInput`, `Card`, `ErrorText`. More primitives (Badge, Select, Dialog, etc.) get added organically as later phases need them — no upfront full component-library port.

## Error handling

- Network/auth errors from Supabase calls surface inline under the relevant field (same UX pattern as web's login/signup forms), via the same generic messages Supabase returns (e.g. "Invalid login credentials").
- No global error boundary needed yet at M0 scale — revisit in M7 polish phase alongside the rest of error/loading-state work.

## Testing / verification for M0

No Playwright-equivalent automated E2E for mobile at this stage (out of scope — could be a future consideration, not M0). Verification is manual, against **local Supabase** (docker), run through Expo Go on at least one Android and one iOS target (simulator/emulator acceptable):

1. Fresh signup → email confirm (local dev has `enable_confirmations=false`, so this should complete without a real email) → onboarding → lands in `(app)` placeholder.
2. Login with existing seeded internal user → lands in `(app)` placeholder.
3. Login with a seeded vendor account → lands on `/vendor-unavailable`.
4. Kill and reopen the app → session persists (AsyncStorage), no re-login required.
5. Invalid credentials → inline error shown, matching web's messaging.

## Open items deferred to implementation time (not blocking this design)

- Exact Expo SDK version — will check current docs (context7) rather than rely on possibly-stale training knowledge when scaffolding.
- Local-Supabase-reachability-from-device helper (noted above).
- Whether to rename the empty `Mobile/` folder already sitting in the repo root to lowercase `mobile/` before scaffolding into it (harmless either way on Windows/NTFS, but keeping lowercase avoids case-sensitivity surprises if anyone later clones on Linux/Mac).
