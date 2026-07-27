# ProcureMaster Mobile — Phase M0 (Scaffold & Auth) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stand up the Expo (React Native) mobile app at `/mobile`, wired to the same production Supabase project as the web app, with working auth (login, signup, password reset, minimal onboarding) and a role-based routing shell — the foundation every later mobile phase builds on.

**Architecture:** Independent Expo project (own `package.json`/`node_modules`, not an npm workspace) that type-only-imports the two shared files in `src/types/` from the repo root. Expo Router for file-based navigation, NativeWind for styling (color tokens ported 1:1 from `tailwind.config.ts`/`globals.css`), plain `@supabase/supabase-js` with an AsyncStorage session adapter (not `@supabase/ssr`, which is cookie-based and web-only).

**Tech Stack:** Expo SDK ~55, React 19.2.0, React Native 0.83.10, Expo Router ~55.0.17, NativeWind 4, TypeScript strict, Jest (`jest-expo` preset), Zod, React Hook Form.

## Global Constraints

- No changes to the root Next.js app, its API routes, or the database schema in this plan.
- `/mobile` gets its own `package.json`/`node_modules` — never add an npm/pnpm workspace linking it to the root.
- Shared code from `src/types/` is imported with `import type` only (relative paths), never copied, never imported as a runtime value.
- Local dev points at local Supabase (docker), matching how the web app's `.env.local` works — never point mobile dev at production Supabase.
- Vendor portal, dashboard content, and every screen beyond auth are explicitly out of scope — later phases (M1–M6).
- **Known limitation carried forward, not fixed here:** existing Next.js API routes authenticate via cookies only (`src/lib/supabase/server.ts`); they cannot authenticate a mobile Bearer-token request. Where M0 needs an authenticated write (onboarding completion), it goes directly to Supabase (RLS-scoped), not through the Next API route. Routes with real server-side logic (Gemini, PDF export, email) remain unreachable from mobile until a future phase adds Bearer-token support to the API auth layer — flagged for the user, not solved here.

---

## File Structure

```
/mobile
  app/
    _layout.tsx                          # root: AuthProvider + routing guard
    (auth)/
      login.tsx
      signup.tsx
      reset-password.tsx                 # request screen
      reset-password-confirm.tsx         # deep-link confirm screen
      onboarding.tsx
    (app)/
      _layout.tsx                        # placeholder authenticated shell
      index.tsx                          # placeholder "you're in" screen (= route "/")
    vendor-unavailable.tsx
  src/
    lib/
      config/
        resolve-local-host.ts
        __tests__/resolve-local-host.test.ts
      api/
        base-url.ts
      supabase/
        client.ts
        jwt.ts
        __tests__/jwt.test.ts
      schemas/
        auth.ts
        __tests__/auth.test.ts
      auth/
        auth-provider.tsx
        resolve-initial-route.ts
        __tests__/resolve-initial-route.test.ts
    components/
      ui/
        button.tsx
        text-input.tsx
        card.tsx
        error-text.tsx
  app.json                               # scheme, name, icon (from scaffold + Task 15 edit)
  babel.config.js
  metro.config.js
  tailwind.config.js
  global.css
  nativewind-env.d.ts
  tsconfig.json
  package.json
  .env.local                             # gitignored, local Supabase + local API
  .env.example                           # committed template
```

---

### Task 1: Scaffold the Expo project

**Files:**
- Create: `mobile/` (entire scaffolded project)

**Interfaces:**
- Produces: a runnable Expo Router + TypeScript app at `/mobile`, verified with `npx tsc --noEmit`.

- [ ] **Step 1: Remove the placeholder empty folder if it collides**

The repo root already has an empty `Mobile/` folder. Windows/NTFS is case-insensitive, so it occupies the same path as `mobile/`. Check first:

Run: `ls "c:\Users\Dell\Desktop\AI Procurement Platform"`
Expected: `Mobile` listed as an empty directory.

If `create-expo-app` in the next step errors because the target isn't empty, run this first:
```bash
rmdir "c:\Users\Dell\Desktop\AI Procurement Platform\Mobile"
```

- [ ] **Step 2: Scaffold with create-expo-app**

Run from the repo root:
```bash
npx create-expo-app@latest mobile --template default
```
Expected: creates `mobile/` with Expo SDK ~55, Expo Router, TypeScript, a `(tabs)` example that we'll replace.

- [ ] **Step 3: Remove the example template screens**

The `default` template ships example tab screens we don't need. Remove them:
```bash
rm -rf "mobile/app/(tabs)" "mobile/app/+not-found.tsx" "mobile/components" "mobile/hooks" "mobile/constants" "mobile/assets/images" 2>/dev/null
```
(Ignore errors for paths that don't exist in the scaffolded output — template contents vary slightly by SDK patch version.)

Leave `mobile/app/_layout.tsx` in place — it gets fully rewritten in Task 11.

- [ ] **Step 4: Verify TypeScript compiles clean**

Run: `cd mobile && npx tsc --noEmit`
Expected: no output, exit code 0.

- [ ] **Step 5: Commit**

```bash
git add mobile
git commit -m "Scaffold Expo Router mobile app at /mobile"
```

---

### Task 2: Set up Jest

**Files:**
- Modify: `mobile/package.json`
- Create: `mobile/src/lib/__tests__/smoke.test.ts`

**Interfaces:**
- Produces: `npm test` runnable from `/mobile`, used by every later TDD task in this plan.

- [ ] **Step 1: Install jest-expo and jest**

```bash
cd mobile
npx expo install jest-expo
npm install --save-dev jest @types/jest
```

- [ ] **Step 2: Add the test script and jest config to package.json**

Add to `mobile/package.json`:
```json
{
  "scripts": {
    "test": "jest"
  },
  "jest": {
    "preset": "jest-expo"
  }
}
```
(Add `"test"` alongside the existing `scripts` entries the template generated; add the top-level `"jest"` key alongside `"scripts"`.)

- [ ] **Step 3: Write a smoke test**

Create `mobile/src/lib/__tests__/smoke.test.ts`:
```ts
describe('smoke', () => {
  it('runs', () => {
    expect(1 + 1).toBe(2)
  })
})
```

- [ ] **Step 4: Run it**

Run: `npm test`
Expected: `PASS src/lib/__tests__/smoke.test.ts`, 1 passed.

- [ ] **Step 5: Commit**

```bash
git add mobile/package.json mobile/package-lock.json mobile/src/lib/__tests__/smoke.test.ts
git commit -m "Set up Jest for mobile"
```

---

### Task 3: Environment config and local-host resolution helper

**Files:**
- Create: `mobile/src/lib/config/resolve-local-host.ts`
- Test: `mobile/src/lib/config/__tests__/resolve-local-host.test.ts`
- Create: `mobile/src/lib/api/base-url.ts`
- Create: `mobile/.env.local` (gitignored)
- Create: `mobile/.env.example` (committed)
- Modify: `mobile/.gitignore`

**Interfaces:**
- Produces: `resolveLocalHost(url: string, platform: 'ios' | 'android' | 'web', isDev: boolean): string` — used by Task 4 (Supabase client) and this task's `API_URL`.
- Produces: `API_URL: string` (in `src/lib/api/base-url.ts`) — used by Task 13 (signup) and Task 16 (onboarding).

- [ ] **Step 1: Write the failing test**

Create `mobile/src/lib/config/__tests__/resolve-local-host.test.ts`:
```ts
import { resolveLocalHost } from '../resolve-local-host'

describe('resolveLocalHost', () => {
  it('leaves the URL untouched in production', () => {
    expect(resolveLocalHost('http://127.0.0.1:54321', 'android', false)).toBe(
      'http://127.0.0.1:54321'
    )
  })

  it('rewrites 127.0.0.1 to 10.0.2.2 for the Android emulator in dev', () => {
    expect(resolveLocalHost('http://127.0.0.1:54321', 'android', true)).toBe(
      'http://10.0.2.2:54321'
    )
  })

  it('rewrites localhost to 10.0.2.2 for the Android emulator in dev', () => {
    expect(resolveLocalHost('http://localhost:54321', 'android', true)).toBe(
      'http://10.0.2.2:54321'
    )
  })

  it('leaves the URL untouched for iOS in dev', () => {
    expect(resolveLocalHost('http://127.0.0.1:54321', 'ios', true)).toBe(
      'http://127.0.0.1:54321'
    )
  })

  it('leaves a LAN IP untouched on Android (physical device, set manually)', () => {
    expect(resolveLocalHost('http://192.168.1.50:54321', 'android', true)).toBe(
      'http://192.168.1.50:54321'
    )
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- resolve-local-host`
Expected: FAIL — `Cannot find module '../resolve-local-host'`

- [ ] **Step 3: Write the implementation**

Create `mobile/src/lib/config/resolve-local-host.ts`:
```ts
/**
 * The Android emulator can't reach the host machine via 127.0.0.1/localhost —
 * it needs the special alias 10.0.2.2. iOS simulator and physical devices
 * (given a LAN IP set manually in .env.local) don't need any rewrite.
 */
export function resolveLocalHost(
  url: string,
  platform: 'ios' | 'android' | 'web',
  isDev: boolean
): string {
  if (!isDev || platform !== 'android') return url
  return url.replace('127.0.0.1', '10.0.2.2').replace('localhost', '10.0.2.2')
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- resolve-local-host`
Expected: PASS, 5 passed.

- [ ] **Step 5: Create the env files**

Create `mobile/.env.example`:
```
# Same local Supabase instance the web app's `supabase start` runs (see
# root .env.local). On a physical Android device, replace 127.0.0.1 with
# your machine's LAN IP.
EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
EXPO_PUBLIC_SUPABASE_ANON_KEY=

# The Next.js dev server (`npm run dev` at the repo root), same host-reachability caveat.
EXPO_PUBLIC_API_URL=http://127.0.0.1:3000
```

Create `mobile/.env.local` — copy the exact `NEXT_PUBLIC_SUPABASE_URL`/`NEXT_PUBLIC_SUPABASE_ANON_KEY` values from the repo root's `.env.local` (same local Supabase instance, same anon key) into the `EXPO_PUBLIC_` names above, and set `EXPO_PUBLIC_API_URL=http://127.0.0.1:3000`.

- [ ] **Step 6: Wire up the gitignore**

Modify `mobile/.gitignore` (created by the scaffold) — append:
```
.env*
!.env.example
```

- [ ] **Step 7: Create the API base URL helper**

Create `mobile/src/lib/api/base-url.ts`:
```ts
import { Platform } from 'react-native'
import { resolveLocalHost } from '../config/resolve-local-host'

export const API_URL = resolveLocalHost(
  process.env.EXPO_PUBLIC_API_URL!,
  Platform.OS as 'ios' | 'android' | 'web',
  __DEV__
)
```

- [ ] **Step 8: Commit**

```bash
git add mobile/src/lib/config mobile/src/lib/api mobile/.env.example mobile/.gitignore
git commit -m "Add mobile env config and local-host resolution helper"
```
(`.env.local` is gitignored — do not add it.)

---

### Task 4: Supabase client with AsyncStorage session persistence

**Files:**
- Create: `mobile/src/lib/supabase/client.ts`

**Interfaces:**
- Consumes: `resolveLocalHost` from Task 3; `Database` type from repo-root `src/types/database.ts`.
- Produces: `supabase` (a `SupabaseClient<Database>` instance) — used by every screen from Task 10 onward.

- [ ] **Step 1: Install dependencies**

```bash
cd mobile
npx expo install @supabase/supabase-js @react-native-async-storage/async-storage react-native-url-polyfill
```

- [ ] **Step 2: Write the client**

Create `mobile/src/lib/supabase/client.ts`:
```ts
import 'react-native-url-polyfill/auto'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { AppState, Platform } from 'react-native'
import { createClient, processLock } from '@supabase/supabase-js'
import type { Database } from '../../../../src/types/database'
import { resolveLocalHost } from '../config/resolve-local-host'

const rawUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!

const supabaseUrl = resolveLocalHost(
  rawUrl,
  Platform.OS as 'ios' | 'android' | 'web',
  __DEV__
)

export const supabase = createClient<Database>(supabaseUrl, anonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
    lock: processLock,
  },
})

AppState.addEventListener('change', (state) => {
  if (state === 'active') {
    supabase.auth.startAutoRefresh()
  } else {
    supabase.auth.stopAutoRefresh()
  }
})
```

- [ ] **Step 3: Verify it type-checks (proves the shared-type import resolves)**

Run: `cd mobile && npx tsc --noEmit`
Expected: no errors. This is the proof that the relative `import type { Database } from '../../../../src/types/database'` correctly reaches the root `src/types/database.ts` — the core premise of the "no workspace, type-only imports" architecture decision.

- [ ] **Step 4: Commit**

```bash
git add mobile/src/lib/supabase/client.ts mobile/package.json mobile/package-lock.json
git commit -m "Add mobile Supabase client with AsyncStorage session persistence"
```

---

### Task 5: Port `decodeAppMetadata`

**Files:**
- Create: `mobile/src/lib/supabase/jwt.ts`
- Test: `mobile/src/lib/supabase/__tests__/jwt.test.ts`

**Interfaces:**
- Consumes: `AppMetadata` type from repo-root `src/types/index.ts`.
- Produces: `decodeAppMetadata(accessToken: string): Partial<AppMetadata>` — used by Task 10 (auth provider) and Task 12 (login screen).

- [ ] **Step 1: Write the failing tests**

Create `mobile/src/lib/supabase/__tests__/jwt.test.ts`:
```ts
import { decodeAppMetadata } from '../jwt'

function makeToken(appMetadata: Record<string, unknown>): string {
  const payload = Buffer.from(JSON.stringify({ app_metadata: appMetadata })).toString(
    'base64url'
  )
  return `header.${payload}.signature`
}

describe('decodeAppMetadata', () => {
  it('extracts app_metadata claims from a valid token', () => {
    const token = makeToken({
      org_id: 'org-1',
      role: 'procurement_manager',
      user_type: 'internal',
    })
    expect(decodeAppMetadata(token)).toEqual({
      org_id: 'org-1',
      role: 'procurement_manager',
      user_type: 'internal',
    })
  })

  it('returns an empty object for a token with no payload segment', () => {
    expect(decodeAppMetadata('not-a-jwt')).toEqual({})
  })

  it('returns an empty object when app_metadata is absent', () => {
    const payload = Buffer.from(JSON.stringify({})).toString('base64url')
    expect(decodeAppMetadata(`header.${payload}.signature`)).toEqual({})
  })

  it('returns an empty object when the payload is not valid JSON', () => {
    const notJson = Buffer.from('not-json').toString('base64url')
    expect(decodeAppMetadata(`header.${notJson}.signature`)).toEqual({})
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- jwt.test`
Expected: FAIL — `Cannot find module '../jwt'`

- [ ] **Step 3: Port the implementation verbatim from the web app**

Create `mobile/src/lib/supabase/jwt.ts` (identical logic to `src/lib/supabase/jwt.ts` on web — no DOM dependency, so it ports as-is):
```ts
import type { AppMetadata } from '../../../../src/types'

/**
 * Decodes the app_metadata claims injected into the JWT payload by
 * custom_access_token_hook (see supabase/migrations/0022_functions.sql).
 * Ported verbatim from the web app's src/lib/supabase/jwt.ts — same JWT
 * shape, same custom claims, same hook.
 */
export function decodeAppMetadata(accessToken: string): Partial<AppMetadata> {
  try {
    const payload = accessToken.split('.')[1]
    if (!payload) return {}
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/')
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4)
    const json =
      typeof atob === 'function' ? atob(padded) : Buffer.from(padded, 'base64').toString('utf-8')
    const claims = JSON.parse(json)
    return (claims.app_metadata ?? {}) as Partial<AppMetadata>
  } catch {
    return {}
  }
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- jwt.test`
Expected: PASS, 4 passed.

- [ ] **Step 5: Commit**

```bash
git add mobile/src/lib/supabase/jwt.ts mobile/src/lib/supabase/__tests__/jwt.test.ts
git commit -m "Port decodeAppMetadata to mobile"
```

---

### Task 6: Port auth validation schemas

**Files:**
- Create: `mobile/src/lib/schemas/auth.ts`
- Test: `mobile/src/lib/schemas/__tests__/auth.test.ts`

**Interfaces:**
- Produces: `loginSchema`, `requestResetSchema`, `setPasswordSchema`, `signupSchema` (Zod schemas) and their inferred types (`LoginFormValues`, `RequestResetFormValues`, `SetPasswordFormValues`, `SignupFormValues`) — used by Tasks 12–16.

- [ ] **Step 1: Install zod**

```bash
cd mobile
npm install zod
```

- [ ] **Step 2: Write the failing tests**

Create `mobile/src/lib/schemas/__tests__/auth.test.ts`:
```ts
import { loginSchema, requestResetSchema, setPasswordSchema, signupSchema } from '../auth'

describe('loginSchema', () => {
  it('accepts a valid email and non-empty password', () => {
    expect(loginSchema.safeParse({ email: 'a@b.com', password: 'x' }).success).toBe(true)
  })
  it('rejects an invalid email', () => {
    expect(loginSchema.safeParse({ email: 'not-an-email', password: 'x' }).success).toBe(false)
  })
  it('rejects an empty password', () => {
    expect(loginSchema.safeParse({ email: 'a@b.com', password: '' }).success).toBe(false)
  })
})

describe('requestResetSchema', () => {
  it('rejects an invalid email', () => {
    expect(requestResetSchema.safeParse({ email: 'nope' }).success).toBe(false)
  })
})

describe('setPasswordSchema', () => {
  it('rejects a password under 6 characters', () => {
    expect(
      setPasswordSchema.safeParse({ password: 'abc', confirmPassword: 'abc' }).success
    ).toBe(false)
  })
  it('rejects mismatched passwords', () => {
    const result = setPasswordSchema.safeParse({
      password: 'abcdef',
      confirmPassword: 'abcdeg',
    })
    expect(result.success).toBe(false)
  })
  it('accepts matching passwords of at least 6 characters', () => {
    expect(
      setPasswordSchema.safeParse({ password: 'abcdef', confirmPassword: 'abcdef' }).success
    ).toBe(true)
  })
})

describe('signupSchema', () => {
  it('requires orgName, fullName, a valid email, and a 6+ char password', () => {
    expect(
      signupSchema.safeParse({
        orgName: 'Acme',
        fullName: 'Jane Doe',
        email: 'jane@acme.com',
        password: 'abcdef',
      }).success
    ).toBe(true)
  })
  it('rejects a missing orgName', () => {
    expect(
      signupSchema.safeParse({
        orgName: '',
        fullName: 'Jane Doe',
        email: 'jane@acme.com',
        password: 'abcdef',
      }).success
    ).toBe(false)
  })
})
```

- [ ] **Step 3: Run tests to verify they fail**

Run: `npm test -- schemas/auth`
Expected: FAIL — `Cannot find module '../auth'`

- [ ] **Step 4: Port the schemas verbatim from the web app**

Create `mobile/src/lib/schemas/auth.ts` (identical to `src/lib/schemas/auth.ts` on web):
```ts
import { z } from 'zod'

export const loginSchema = z.object({
  email: z.string().min(1, 'Email is required').email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
})
export type LoginFormValues = z.infer<typeof loginSchema>

export const requestResetSchema = z.object({
  email: z.string().min(1, 'Email is required').email('Enter a valid email address'),
})
export type RequestResetFormValues = z.infer<typeof requestResetSchema>

export const setPasswordSchema = z
  .object({
    password: z.string().min(6, 'Password must be at least 6 characters'),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })
export type SetPasswordFormValues = z.infer<typeof setPasswordSchema>

export const signupSchema = z.object({
  orgName: z.string().min(1, 'Organisation name is required'),
  fullName: z.string().min(1, 'Full name is required'),
  email: z.string().min(1, 'Email is required').email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
})
export type SignupFormValues = z.infer<typeof signupSchema>
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `npm test -- schemas/auth`
Expected: PASS, 9 passed.

- [ ] **Step 6: Commit**

```bash
git add mobile/src/lib/schemas mobile/package.json mobile/package-lock.json
git commit -m "Port auth validation schemas to mobile"
```

---

### Task 7: `resolveInitialRoute` — routing decision logic

**Files:**
- Create: `mobile/src/lib/auth/resolve-initial-route.ts`
- Test: `mobile/src/lib/auth/__tests__/resolve-initial-route.test.ts`

**Interfaces:**
- Consumes: `AppMetadata` type from repo-root `src/types/index.ts`.
- Produces: `resolveInitialRoute(hasSession: boolean, appMetadata: Partial<AppMetadata>): '/login' | '/(app)' | '/vendor-unavailable'` — used by Task 11 (root layout).

- [ ] **Step 1: Write the failing tests**

Create `mobile/src/lib/auth/__tests__/resolve-initial-route.test.ts`:
```ts
import { resolveInitialRoute } from '../resolve-initial-route'

describe('resolveInitialRoute', () => {
  it('sends unauthenticated users to login', () => {
    expect(resolveInitialRoute(false, {})).toBe('/login')
  })

  it('sends internal users with valid claims to the app shell', () => {
    expect(resolveInitialRoute(true, { org_id: 'org-1', user_type: 'internal' })).toBe('/(app)')
  })

  it('sends vendor users to the not-yet-available screen', () => {
    expect(resolveInitialRoute(true, { org_id: 'org-1', user_type: 'vendor' })).toBe(
      '/vendor-unavailable'
    )
  })

  it('treats a session with missing claims (deactivated account) as unauthenticated', () => {
    expect(resolveInitialRoute(true, {})).toBe('/login')
  })

  it('treats a session missing only org_id as unauthenticated', () => {
    expect(resolveInitialRoute(true, { user_type: 'internal' })).toBe('/login')
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- resolve-initial-route`
Expected: FAIL — `Cannot find module '../resolve-initial-route'`

- [ ] **Step 3: Write the implementation**

Create `mobile/src/lib/auth/resolve-initial-route.ts`:
```ts
import type { AppMetadata } from '../../../../src/types'

export type InitialRoute = '/login' | '/(app)' | '/vendor-unavailable'

/**
 * Mirrors the web login handler's post-auth routing (src/app/(auth)/login/page.tsx):
 * missing org_id/user_type means the custom_access_token_hook didn't inject
 * claims, which only happens for a deactivated profile/vendor_account —
 * treated the same as "not authenticated".
 */
export function resolveInitialRoute(
  hasSession: boolean,
  appMetadata: Partial<AppMetadata>
): InitialRoute {
  if (!hasSession) return '/login'
  if (!appMetadata.org_id || !appMetadata.user_type) return '/login'
  if (appMetadata.user_type === 'vendor') return '/vendor-unavailable'
  return '/(app)'
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- resolve-initial-route`
Expected: PASS, 5 passed.

- [ ] **Step 5: Commit**

```bash
git add mobile/src/lib/auth/resolve-initial-route.ts mobile/src/lib/auth/__tests__
git commit -m "Add resolveInitialRoute routing decision logic"
```

---

### Task 8: NativeWind setup with ported color tokens

**Files:**
- Create: `mobile/tailwind.config.js`
- Create: `mobile/global.css`
- Create: `mobile/nativewind-env.d.ts`
- Modify: `mobile/babel.config.js`
- Create: `mobile/metro.config.js`

**Interfaces:**
- Produces: `className` prop usable on any RN component in the app, with `bg-primary`, `text-foreground`, `border-border`, etc. available — used starting Task 9.

- [ ] **Step 1: Install dependencies**

```bash
cd mobile
npx expo install nativewind tailwindcss@^3.4.17 react-native-reanimated react-native-safe-area-context
```

- [ ] **Step 2: Create the Tailwind config with tokens ported from the web app**

Create `mobile/tailwind.config.js` — colors are the exact same HSL values as `src/app/globals.css`'s `:root` block (light theme only for M0; dark mode is a later-phase nice-to-have, not in scope):
```js
/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{js,jsx,ts,tsx}', './src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        background: 'hsl(0, 0%, 100%)',
        foreground: 'hsl(222, 47%, 11%)',
        card: { DEFAULT: 'hsl(0, 0%, 100%)', foreground: 'hsl(222, 47%, 11%)' },
        primary: { DEFAULT: 'hsl(225, 73%, 47%)', foreground: 'hsl(0, 0%, 100%)' },
        secondary: { DEFAULT: 'hsl(214, 32%, 91%)', foreground: 'hsl(222, 47%, 11%)' },
        muted: { DEFAULT: 'hsl(220, 14%, 96%)', foreground: 'hsl(215, 16%, 47%)' },
        accent: { DEFAULT: 'hsl(214, 100%, 94%)', foreground: 'hsl(222, 47%, 11%)' },
        destructive: { DEFAULT: 'hsl(0, 72%, 51%)', foreground: 'hsl(0, 0%, 100%)' },
        border: 'hsl(214, 32%, 91%)',
        input: 'hsl(214, 32%, 91%)',
        ring: 'hsl(225, 73%, 47%)',
      },
    },
  },
  plugins: [],
}
```

- [ ] **Step 3: Create the global stylesheet**

Create `mobile/global.css`:
```css
@tailwind base;
@tailwind components;
@tailwind utilities;
```

- [ ] **Step 4: Configure Babel**

Replace the contents of `mobile/babel.config.js`:
```js
module.exports = function (api) {
  api.cache(true)
  return {
    presets: [['babel-preset-expo', { jsxImportSource: 'nativewind' }], 'nativewind/babel'],
  }
}
```

- [ ] **Step 5: Configure Metro**

Create `mobile/metro.config.js`:
```js
const { getDefaultConfig } = require('expo/metro-config')
const { withNativeWind } = require('nativewind/metro')

const config = getDefaultConfig(__dirname)

module.exports = withNativeWind(config, { input: './global.css' })
```

- [ ] **Step 6: Add NativeWind's TypeScript types**

Create `mobile/nativewind-env.d.ts`:
```ts
/// <reference types="nativewind/types" />
```

- [ ] **Step 7: Import the stylesheet in the root layout**

Add this as the first line of `mobile/app/_layout.tsx` (the file gets fully rewritten in Task 11, but add this import now so Step 8 below can verify styling end-to-end):
```ts
import '../global.css'
```

- [ ] **Step 8: Verify it renders styled**

Run: `cd mobile && npx expo start` (any platform target), open the app, and confirm no Metro/Babel errors in the terminal. A blank default screen is fine at this point — Task 11 replaces the layout content. This is a manual check (no automated test for build-tool wiring).

- [ ] **Step 9: Commit**

```bash
git add mobile/tailwind.config.js mobile/global.css mobile/nativewind-env.d.ts mobile/babel.config.js mobile/metro.config.js mobile/app/_layout.tsx mobile/package.json mobile/package-lock.json
git commit -m "Configure NativeWind with color tokens ported from the web app"
```

---

### Task 9: UI primitives

**Files:**
- Create: `mobile/src/components/ui/button.tsx`
- Create: `mobile/src/components/ui/text-input.tsx`
- Create: `mobile/src/components/ui/card.tsx`
- Create: `mobile/src/components/ui/error-text.tsx`

**Interfaces:**
- Produces: `<Button>`, `<TextInput>`, `<Card>`, `<ErrorText>` — used by every screen from Task 12 onward.

No automated tests — these are visual RN components with no component-testing infrastructure set up in this phase (per the M0 design spec's testing section, verification is manual). They're verified visually once used in Task 12's login screen.

- [ ] **Step 1: Button**

Create `mobile/src/components/ui/button.tsx`:
```tsx
import { Pressable, Text, type PressableProps } from 'react-native'

type ButtonProps = PressableProps & {
  children: string
  loading?: boolean
  className?: string
}

export function Button({ children, loading, disabled, className = '', ...props }: ButtonProps) {
  const isDisabled = disabled || loading
  return (
    <Pressable
      accessibilityRole="button"
      disabled={isDisabled}
      className={`h-12 w-full items-center justify-center rounded bg-primary ${isDisabled ? 'opacity-50' : ''} ${className}`}
      {...props}
    >
      <Text className="text-base font-medium text-primary-foreground">
        {loading ? 'Please wait…' : children}
      </Text>
    </Pressable>
  )
}
```

- [ ] **Step 2: TextInput**

Create `mobile/src/components/ui/text-input.tsx`:
```tsx
import { TextInput as RNTextInput, type TextInputProps } from 'react-native'

export function TextInput(props: TextInputProps) {
  return (
    <RNTextInput
      className="h-12 w-full rounded border border-input bg-background px-3 text-base text-foreground"
      placeholderTextColor="hsl(215, 16%, 47%)"
      {...props}
    />
  )
}
```

- [ ] **Step 3: Card**

Create `mobile/src/components/ui/card.tsx`:
```tsx
import { View, type ViewProps } from 'react-native'

export function Card({ className = '', ...props }: ViewProps & { className?: string }) {
  return <View className={`rounded border border-border bg-card p-6 ${className}`} {...props} />
}
```

- [ ] **Step 4: ErrorText**

Create `mobile/src/components/ui/error-text.tsx`:
```tsx
import { Text } from 'react-native'

export function ErrorText({ children }: { children: string }) {
  return (
    <Text className="text-sm text-destructive" accessibilityRole="alert">
      {children}
    </Text>
  )
}
```

- [ ] **Step 5: Verify it type-checks**

Run: `cd mobile && npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 6: Commit**

```bash
git add mobile/src/components/ui
git commit -m "Add mobile UI primitives (Button, TextInput, Card, ErrorText)"
```

---

### Task 10: Auth provider

**Files:**
- Create: `mobile/src/lib/auth/auth-provider.tsx`

**Interfaces:**
- Consumes: `supabase` (Task 4), `decodeAppMetadata` (Task 5).
- Produces: `<AuthProvider>` and `useAuth(): { session: Session | null; appMetadata: Partial<AppMetadata>; loading: boolean }` — used by Task 11 (root layout) and Task 12 (login screen).

No automated test — this is a React context provider wired to real Supabase calls; verified manually as part of Task 18's end-to-end pass (session persists across app restarts is checklist item 4).

- [ ] **Step 1: Write the provider**

Create `mobile/src/lib/auth/auth-provider.tsx`:
```tsx
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../supabase/client'
import { decodeAppMetadata } from '../supabase/jwt'
import type { AppMetadata } from '../../../../src/types'

type AuthContextValue = {
  session: Session | null
  appMetadata: Partial<AppMetadata>
  loading: boolean
}

const AuthContext = createContext<AuthContextValue>({
  session: null,
  appMetadata: {},
  loading: true,
})

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session: initial } }) => {
      setSession(initial)
      setLoading(false)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next)
    })

    return () => subscription.unsubscribe()
  }, [])

  const appMetadata = session ? decodeAppMetadata(session.access_token) : {}

  return (
    <AuthContext.Provider value={{ session, appMetadata, loading }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
```

- [ ] **Step 2: Verify it type-checks**

Run: `cd mobile && npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add mobile/src/lib/auth/auth-provider.tsx
git commit -m "Add mobile auth session provider"
```

---

### Task 11: Root layout — routing guard

**Files:**
- Modify: `mobile/app/_layout.tsx`
- Create: `mobile/app/(app)/_layout.tsx`
- Create: `mobile/app/(app)/index.tsx`

**Interfaces:**
- Consumes: `AuthProvider`/`useAuth` (Task 10), `resolveInitialRoute` (Task 7).
- Produces: the routing shell every screen in Tasks 12–17 mounts under.

- [ ] **Step 1: Rewrite the root layout**

Replace the contents of `mobile/app/_layout.tsx`:
```tsx
import '../global.css'
import { useEffect } from 'react'
import { Slot, useRouter, useSegments } from 'expo-router'
import { AuthProvider, useAuth } from '../src/lib/auth/auth-provider'
import { resolveInitialRoute } from '../src/lib/auth/resolve-initial-route'

function RootNavigation() {
  const { session, appMetadata, loading } = useAuth()
  const segments = useSegments()
  const router = useRouter()

  useEffect(() => {
    if (loading) return

    const target = resolveInitialRoute(!!session, appMetadata)
    const inAuthGroup = segments[0] === '(auth)'
    const inAppGroup = segments[0] === '(app)'
    const onVendorScreen = segments[0] === 'vendor-unavailable'

    if (target === '/login' && !inAuthGroup) {
      router.replace('/login')
    } else if (target === '/(app)' && !inAppGroup) {
      router.replace('/')
    } else if (target === '/vendor-unavailable' && !onVendorScreen) {
      router.replace('/vendor-unavailable')
    }
  }, [loading, session, appMetadata, segments, router])

  return <Slot />
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <RootNavigation />
    </AuthProvider>
  )
}
```

- [ ] **Step 2: Add the placeholder app-group layout**

Create `mobile/app/(app)/_layout.tsx`:
```tsx
import { Stack } from 'expo-router'

export default function AppLayout() {
  return <Stack screenOptions={{ headerShown: false }} />
}
```

- [ ] **Step 3: Add the placeholder app-group index screen**

Create `mobile/app/(app)/index.tsx`:
```tsx
import { View, Text } from 'react-native'
import { useRouter } from 'expo-router'
import { supabase } from '../../src/lib/supabase/client'
import { Button } from '../../src/components/ui/button'

export default function AppHome() {
  const router = useRouter()

  async function onSignOut() {
    await supabase.auth.signOut()
    router.replace('/login')
  }

  return (
    <View className="flex-1 items-center justify-center gap-4 bg-background px-4">
      <Text className="text-xl font-semibold text-foreground">You're in — ProcureMaster</Text>
      <Text className="text-center text-muted-foreground">
        The dashboard and every other screen ship in later phases (M1+). This placeholder
        confirms auth and routing work end-to-end.
      </Text>
      <Button onPress={onSignOut} className="max-w-xs">
        Sign Out
      </Button>
    </View>
  )
}
```

- [ ] **Step 4: Verify it type-checks**

Run: `cd mobile && npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add mobile/app/_layout.tsx "mobile/app/(app)"
git commit -m "Wire up mobile routing guard and placeholder app shell"
```

---

### Task 12: Login screen

**Files:**
- Create: `mobile/app/(auth)/login.tsx`

**Interfaces:**
- Consumes: `supabase` (Task 4), `decodeAppMetadata` (Task 5), `loginSchema`/`LoginFormValues` (Task 6), `Button`/`TextInput`/`ErrorText` (Task 9).

- [ ] **Step 1: Install react-hook-form**

```bash
cd mobile
npm install react-hook-form @hookform/resolvers
```

- [ ] **Step 2: Write the screen**

Create `mobile/app/(auth)/login.tsx`:
```tsx
import { useState } from 'react'
import { View, Text, TouchableOpacity } from 'react-native'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useRouter } from 'expo-router'
import { supabase } from '../../src/lib/supabase/client'
import { decodeAppMetadata } from '../../src/lib/supabase/jwt'
import { loginSchema, type LoginFormValues } from '../../src/lib/schemas/auth'
import { Button } from '../../src/components/ui/button'
import { TextInput } from '../../src/components/ui/text-input'
import { ErrorText } from '../../src/components/ui/error-text'

export default function LoginScreen() {
  const router = useRouter()
  const [serverError, setServerError] = useState<string | null>(null)
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({ resolver: zodResolver(loginSchema) })

  async function onSubmit(values: LoginFormValues) {
    setServerError(null)
    const { data, error } = await supabase.auth.signInWithPassword({
      email: values.email,
      password: values.password,
    })

    if (error || !data.session) {
      setServerError('Invalid email or password')
      return
    }

    const appMetadata = decodeAppMetadata(data.session.access_token)
    if (!appMetadata.org_id || !appMetadata.user_type) {
      setServerError('Your account has been disabled. Contact your administrator.')
      await supabase.auth.signOut()
      return
    }

    router.replace(appMetadata.user_type === 'vendor' ? '/vendor-unavailable' : '/')
  }

  return (
    <View className="flex-1 items-center justify-center bg-background px-4">
      <Text className="mb-8 text-center text-4xl font-bold text-foreground">ProcureMaster</Text>

      <View className="w-full max-w-sm gap-5 rounded border border-border bg-card p-6">
        <View className="gap-1.5">
          <Text className="text-sm text-card-foreground">Email</Text>
          <Controller
            control={control}
            name="email"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                autoCapitalize="none"
                keyboardType="email-address"
                autoComplete="email"
                onBlur={onBlur}
                onChangeText={onChange}
                value={value ?? ''}
              />
            )}
          />
          {errors.email && <ErrorText>{errors.email.message ?? 'Invalid email'}</ErrorText>}
        </View>

        <View className="gap-1.5">
          <Text className="text-sm text-card-foreground">Password</Text>
          <Controller
            control={control}
            name="password"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                secureTextEntry
                autoComplete="current-password"
                onBlur={onBlur}
                onChangeText={onChange}
                value={value ?? ''}
              />
            )}
          />
          {errors.password && (
            <ErrorText>{errors.password.message ?? 'Invalid password'}</ErrorText>
          )}
        </View>

        {serverError && <ErrorText>{serverError}</ErrorText>}

        <Button onPress={handleSubmit(onSubmit)} loading={isSubmitting}>
          Sign In
        </Button>

        <TouchableOpacity onPress={() => router.push('/reset-password')}>
          <Text className="text-center text-sm text-muted-foreground">Forgot password?</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => router.push('/signup')}>
          <Text className="text-center text-sm text-muted-foreground">
            Need an account? <Text className="text-primary">Create one</Text>
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  )
}
```

- [ ] **Step 3: Verify it type-checks**

Run: `cd mobile && npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 4: Manual verification**

Run: `npx expo start`, open on a simulator/emulator with local Supabase (`supabase start`) running. Attempt login with a seeded internal user from `supabase/seed.sql`. Expected: lands on the "You're in" placeholder screen. Attempt with wrong password: expected inline "Invalid email or password".

- [ ] **Step 5: Commit**

```bash
git add "mobile/app/(auth)/login.tsx" mobile/package.json mobile/package-lock.json
git commit -m "Add mobile login screen"
```

---

### Task 13: Signup screen

**Files:**
- Create: `mobile/app/(auth)/signup.tsx`

**Interfaces:**
- Consumes: `API_URL` (Task 3), `signupSchema`/`SignupFormValues` (Task 6), `Button`/`TextInput`/`ErrorText` (Task 9).

- [ ] **Step 1: Write the screen**

Create `mobile/app/(auth)/signup.tsx`:
```tsx
import { useState } from 'react'
import { View, Text } from 'react-native'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useRouter } from 'expo-router'
import { API_URL } from '../../src/lib/api/base-url'
import { signupSchema, type SignupFormValues } from '../../src/lib/schemas/auth'
import { Button } from '../../src/components/ui/button'
import { TextInput } from '../../src/components/ui/text-input'
import { ErrorText } from '../../src/components/ui/error-text'

export default function SignupScreen() {
  const router = useRouter()
  const [serverError, setServerError] = useState<string | null>(null)
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignupFormValues>({ resolver: zodResolver(signupSchema) })

  async function onSubmit(values: SignupFormValues) {
    setServerError(null)

    const res = await fetch(`${API_URL}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(values),
    })

    if (!res.ok) {
      const body = await res.json()
      setServerError(body.error ?? 'Something went wrong. Please try again.')
      return
    }

    router.replace('/onboarding')
  }

  return (
    <View className="flex-1 items-center justify-center bg-background px-4">
      <Text className="mb-8 text-center text-4xl font-bold text-foreground">ProcureMaster</Text>

      <View className="w-full max-w-sm gap-5 rounded border border-border bg-card p-6">
        <Text className="text-2xl font-bold text-card-foreground">Create your organisation</Text>
        <Text className="text-sm text-muted-foreground">
          Set up your ProcureMaster workspace as the first Procurement Manager.
        </Text>

        <View className="gap-1.5">
          <Text className="text-sm text-card-foreground">Organisation Name</Text>
          <Controller
            control={control}
            name="orgName"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput onBlur={onBlur} onChangeText={onChange} value={value ?? ''} />
            )}
          />
          {errors.orgName && <ErrorText>{errors.orgName.message ?? 'Required'}</ErrorText>}
        </View>

        <View className="gap-1.5">
          <Text className="text-sm text-card-foreground">Your Full Name</Text>
          <Controller
            control={control}
            name="fullName"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput onBlur={onBlur} onChangeText={onChange} value={value ?? ''} />
            )}
          />
          {errors.fullName && <ErrorText>{errors.fullName.message ?? 'Required'}</ErrorText>}
        </View>

        <View className="gap-1.5">
          <Text className="text-sm text-card-foreground">Email</Text>
          <Controller
            control={control}
            name="email"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                autoCapitalize="none"
                keyboardType="email-address"
                autoComplete="email"
                onBlur={onBlur}
                onChangeText={onChange}
                value={value ?? ''}
              />
            )}
          />
          {errors.email && <ErrorText>{errors.email.message ?? 'Invalid email'}</ErrorText>}
        </View>

        <View className="gap-1.5">
          <Text className="text-sm text-card-foreground">Password</Text>
          <Controller
            control={control}
            name="password"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                secureTextEntry
                autoComplete="new-password"
                onBlur={onBlur}
                onChangeText={onChange}
                value={value ?? ''}
              />
            )}
          />
          {errors.password && (
            <ErrorText>{errors.password.message ?? 'Invalid password'}</ErrorText>
          )}
        </View>

        {serverError && <ErrorText>{serverError}</ErrorText>}

        <Button onPress={handleSubmit(onSubmit)} loading={isSubmitting}>
          Create Workspace
        </Button>
      </View>
    </View>
  )
}
```

- [ ] **Step 2: Verify it type-checks**

Run: `cd mobile && npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 3: Manual verification**

With the root Next.js dev server running (`npm run dev` at repo root) and local Supabase running, sign up with a fresh email from the mobile app. Expected: navigates to the onboarding screen (built in Task 16). Note: `/api/auth/signup` is a public route (no cookie/session needed) — it's the one existing API route mobile can call directly with zero auth gap, per the Global Constraints note.

- [ ] **Step 4: Commit**

```bash
git add "mobile/app/(auth)/signup.tsx"
git commit -m "Add mobile signup screen"
```

---

### Task 14: Reset-password request screen

**Files:**
- Create: `mobile/app/(auth)/reset-password.tsx`

**Interfaces:**
- Consumes: `supabase` (Task 4), `requestResetSchema`/`RequestResetFormValues` (Task 6), `Button`/`TextInput`/`ErrorText` (Task 9).

- [ ] **Step 1: Install expo-linking**

```bash
cd mobile
npx expo install expo-linking expo-auth-session expo-web-browser
```

- [ ] **Step 2: Write the screen**

Create `mobile/app/(auth)/reset-password.tsx`:
```tsx
import { useState } from 'react'
import { View, Text } from 'react-native'
import * as Linking from 'expo-linking'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useRouter } from 'expo-router'
import { supabase } from '../../src/lib/supabase/client'
import { requestResetSchema, type RequestResetFormValues } from '../../src/lib/schemas/auth'
import { Button } from '../../src/components/ui/button'
import { TextInput } from '../../src/components/ui/text-input'
import { ErrorText } from '../../src/components/ui/error-text'

export default function ResetPasswordRequestScreen() {
  const router = useRouter()
  const [sent, setSent] = useState(false)
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RequestResetFormValues>({ resolver: zodResolver(requestResetSchema) })

  async function onSubmit(values: RequestResetFormValues) {
    await supabase.auth.resetPasswordForEmail(values.email, {
      redirectTo: Linking.createURL('reset-password-confirm'),
    })
    // Always show success regardless of whether the email exists (security) —
    // same behavior as web's request-reset page.
    setSent(true)
  }

  if (sent) {
    return (
      <View className="flex-1 items-center justify-center gap-4 bg-background px-4">
        <Text className="text-center text-2xl font-bold text-foreground">Check your email</Text>
        <Text className="text-center text-muted-foreground">
          If that email exists, a reset link has been sent.
        </Text>
        <Button onPress={() => router.replace('/login')} className="max-w-xs">
          Back to Login
        </Button>
      </View>
    )
  }

  return (
    <View className="flex-1 items-center justify-center bg-background px-4">
      <View className="w-full max-w-sm gap-5 rounded border border-border bg-card p-6">
        <Text className="text-2xl font-bold text-card-foreground">Reset your password</Text>
        <Text className="text-sm text-muted-foreground">
          Enter your email address and we&apos;ll send you a link to reset your password.
        </Text>

        <View className="gap-1.5">
          <Text className="text-sm text-card-foreground">Email</Text>
          <Controller
            control={control}
            name="email"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                autoCapitalize="none"
                keyboardType="email-address"
                onBlur={onBlur}
                onChangeText={onChange}
                value={value ?? ''}
              />
            )}
          />
          {errors.email && <ErrorText>{errors.email.message ?? 'Invalid email'}</ErrorText>}
        </View>

        <Button onPress={handleSubmit(onSubmit)} loading={isSubmitting}>
          Send Reset Link
        </Button>
      </View>
    </View>
  )
}
```

- [ ] **Step 3: Verify it type-checks**

Run: `cd mobile && npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add "mobile/app/(auth)/reset-password.tsx" mobile/package.json mobile/package-lock.json
git commit -m "Add mobile reset-password request screen"
```

---

### Task 15: Reset-password confirm screen (deep link)

**Files:**
- Create: `mobile/app/(auth)/reset-password-confirm.tsx`
- Modify: `mobile/app.json`

**Interfaces:**
- Consumes: `supabase` (Task 4), `setPasswordSchema`/`SetPasswordFormValues` (Task 6), `Button`/`TextInput`/`ErrorText` (Task 9).

- [ ] **Step 1: Add the custom URL scheme**

In `mobile/app.json`, under the top-level `"expo"` key, add (or confirm — the scaffold may have already set a default scheme matching the app slug):
```json
{
  "expo": {
    "scheme": "procuremaster"
  }
}
```

- [ ] **Step 2: Write the screen**

Create `mobile/app/(auth)/reset-password-confirm.tsx`:
```tsx
import { useCallback, useEffect, useState } from 'react'
import { View, Text } from 'react-native'
import * as Linking from 'expo-linking'
import * as QueryParams from 'expo-auth-session/build/QueryParams'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useRouter } from 'expo-router'
import { supabase } from '../../src/lib/supabase/client'
import { setPasswordSchema, type SetPasswordFormValues } from '../../src/lib/schemas/auth'
import { Button } from '../../src/components/ui/button'
import { TextInput } from '../../src/components/ui/text-input'
import { ErrorText } from '../../src/components/ui/error-text'

export default function ResetPasswordConfirmScreen() {
  const router = useRouter()
  const [sessionReady, setSessionReady] = useState(false)
  const [linkError, setLinkError] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)
  const url = Linking.useURL()

  const createSessionFromUrl = useCallback(async (incomingUrl: string) => {
    const { params, errorCode } = QueryParams.getQueryParams(incomingUrl)
    if (errorCode || !params.access_token || !params.refresh_token) {
      setLinkError(true)
      return
    }
    const { error } = await supabase.auth.setSession({
      access_token: params.access_token,
      refresh_token: params.refresh_token,
    })
    if (error) {
      setLinkError(true)
      return
    }
    setSessionReady(true)
  }, [])

  useEffect(() => {
    if (url) createSessionFromUrl(url)
  }, [url, createSessionFromUrl])

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SetPasswordFormValues>({ resolver: zodResolver(setPasswordSchema) })

  async function onSubmit(values: SetPasswordFormValues) {
    setServerError(null)
    const { error } = await supabase.auth.updateUser({ password: values.password })
    if (error) {
      setServerError(error.message)
      return
    }
    await supabase.auth.signOut()
    router.replace('/login')
  }

  if (linkError) {
    return (
      <View className="flex-1 items-center justify-center gap-2 bg-background px-4">
        <Text className="text-2xl font-bold text-foreground">Link expired</Text>
        <Text className="text-center text-muted-foreground">
          This link has expired. Request a new one.
        </Text>
      </View>
    )
  }

  if (!sessionReady) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <Text className="text-muted-foreground">Verifying link…</Text>
      </View>
    )
  }

  return (
    <View className="flex-1 items-center justify-center bg-background px-4">
      <View className="w-full max-w-sm gap-5 rounded border border-border bg-card p-6">
        <Text className="text-2xl font-bold text-card-foreground">Set a new password</Text>

        <View className="gap-1.5">
          <Text className="text-sm text-card-foreground">New Password</Text>
          <Controller
            control={control}
            name="password"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                secureTextEntry
                onBlur={onBlur}
                onChangeText={onChange}
                value={value ?? ''}
              />
            )}
          />
          {errors.password && (
            <ErrorText>{errors.password.message ?? 'Invalid password'}</ErrorText>
          )}
        </View>

        <View className="gap-1.5">
          <Text className="text-sm text-card-foreground">Confirm Password</Text>
          <Controller
            control={control}
            name="confirmPassword"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                secureTextEntry
                onBlur={onBlur}
                onChangeText={onChange}
                value={value ?? ''}
              />
            )}
          />
          {errors.confirmPassword && (
            <ErrorText>{errors.confirmPassword.message ?? 'Passwords must match'}</ErrorText>
          )}
        </View>

        {serverError && <ErrorText>{serverError}</ErrorText>}

        <Button onPress={handleSubmit(onSubmit)} loading={isSubmitting}>
          Set Password
        </Button>
      </View>
    </View>
  )
}
```

- [ ] **Step 3: Verify it type-checks**

Run: `cd mobile && npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 4: Note for manual verification (Task 18)**

This flow can only be fully exercised once the app is installed as a standalone dev build or via a deep-link-capable Expo Go session (`npx expo start` prints a `exp://` URL; the custom `procuremaster://` scheme activates once the app is built with `npx expo prebuild` or via EAS — out of scope for M0's Expo-Go-only testing). For M0, verify only that:
- The screen renders without crashing when navigated to directly (`router.push('/reset-password-confirm')` with no URL params) — expect the "Link expired" state, since `Linking.useURL()` returns `null` on direct navigation.
- `npx tsc --noEmit` and the Metro bundle both stay clean.

Full deep-link round-trip verification (tap the email link on a real device, land in the app, set a new password) is deferred to M7 once EAS dev builds exist — record this explicitly as a known gap, not silently skipped.

- [ ] **Step 5: Commit**

```bash
git add "mobile/app/(auth)/reset-password-confirm.tsx" mobile/app.json mobile/package.json mobile/package-lock.json
git commit -m "Add mobile reset-password confirm screen with deep link handling"
```

---

### Task 16: Onboarding screen (minimal)

**Files:**
- Create: `mobile/app/(auth)/onboarding.tsx`

**Interfaces:**
- Consumes: `supabase` (Task 4), `Button`/`TextInput`/`ErrorText` (Task 9).

**Scope note:** the web app's onboarding is a 3-step wizard (org profile + logo/currency, team invites, complete). M0 ports only the part required to reach the dashboard — confirming the organisation name and flipping `onboarding_complete`. Team invites are Settings-realm functionality and move to M5 alongside the rest of org/team management, not duplicated here. The completion write goes **directly to Supabase** (`profiles` table, RLS-scoped to the caller), not through `PATCH /api/auth/onboarding/complete` — that route requires a cookie session mobile doesn't have (see Global Constraints); the direct write does exactly what that route's handler does internally, with zero backend change.

- [ ] **Step 1: Write the screen**

Create `mobile/app/(auth)/onboarding.tsx`:
```tsx
import { useEffect, useState } from 'react'
import { View, Text } from 'react-native'
import { useRouter } from 'expo-router'
import { supabase } from '../../src/lib/supabase/client'
import { Button } from '../../src/components/ui/button'
import { TextInput } from '../../src/components/ui/text-input'
import { ErrorText } from '../../src/components/ui/error-text'

export default function OnboardingScreen() {
  const router = useRouter()
  const [orgName, setOrgName] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    supabase
      .from('organisations')
      .select('name')
      .single()
      .then(({ data }) => {
        if (data) setOrgName(data.name)
        setLoading(false)
      })
  }, [])

  async function onComplete() {
    setError(null)
    if (!orgName.trim()) {
      setError('Organisation name is required')
      return
    }
    setSaving(true)

    // No .eq() filter needed — the org_update RLS policy already scopes this
    // to the caller's own org (id = get_org_id()). Same pattern as web's
    // onboarding Step 1 (src/app/(auth)/onboarding/page.tsx).
    await supabase.from('organisations').update({ name: orgName })

    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (user) {
      await supabase.from('profiles').update({ onboarding_complete: true }).eq('id', user.id)
    }

    setSaving(false)
    router.replace('/')
  }

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <Text className="text-muted-foreground">Loading…</Text>
      </View>
    )
  }

  return (
    <View className="flex-1 items-center justify-center bg-background px-4">
      <View className="w-full max-w-sm gap-5 rounded border border-border bg-card p-6">
        <Text className="text-2xl font-bold text-card-foreground">Your workspace</Text>
        <Text className="text-sm text-muted-foreground">
          Confirm your organisation name to finish setting up ProcureMaster. You can invite team
          members later from Settings.
        </Text>

        <View className="gap-1.5">
          <Text className="text-sm text-card-foreground">Organisation Name</Text>
          <TextInput value={orgName} onChangeText={setOrgName} />
          {error && <ErrorText>{error}</ErrorText>}
        </View>

        <Button onPress={onComplete} loading={saving}>
          Go to Dashboard
        </Button>
      </View>
    </View>
  )
}
```

- [ ] **Step 2: Verify it type-checks**

Run: `cd mobile && npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 3: Manual verification**

Immediately after the Task 13 signup flow, confirm: organisation name pre-fills from the just-created org, editing and tapping "Go to Dashboard" navigates to the `(app)` placeholder, and re-opening the app afterward (Task 11's routing guard) goes straight to `(app)` rather than back to onboarding.

- [ ] **Step 4: Commit**

```bash
git add "mobile/app/(auth)/onboarding.tsx"
git commit -m "Add mobile onboarding screen (minimal, org-name confirmation only)"
```

---

### Task 17: Vendor-unavailable screen

**Files:**
- Create: `mobile/app/vendor-unavailable.tsx`

**Interfaces:**
- Consumes: `supabase` (Task 4), `Button` (Task 9).

- [ ] **Step 1: Write the screen**

Create `mobile/app/vendor-unavailable.tsx`:
```tsx
import { View, Text } from 'react-native'
import { useRouter } from 'expo-router'
import { supabase } from '../src/lib/supabase/client'
import { Button } from '../src/components/ui/button'

export default function VendorUnavailableScreen() {
  const router = useRouter()

  async function onSignOut() {
    await supabase.auth.signOut()
    router.replace('/login')
  }

  return (
    <View className="flex-1 items-center justify-center gap-4 bg-background px-4">
      <Text className="text-center text-2xl font-bold text-foreground">
        Not available on mobile yet
      </Text>
      <Text className="text-center text-muted-foreground">
        The vendor portal isn't available in the mobile app yet — please use{' '}
        procuremaster-eight.vercel.app on the web for now.
      </Text>
      <Button onPress={onSignOut} className="max-w-xs">
        Sign Out
      </Button>
    </View>
  )
}
```

- [ ] **Step 2: Verify it type-checks**

Run: `cd mobile && npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add mobile/app/vendor-unavailable.tsx
git commit -m "Add mobile vendor-unavailable screen"
```

---

### Task 18: End-to-end manual verification and push

**Files:** none (verification + push only)

- [ ] **Step 1: Run the full automated suite**

```bash
cd mobile
npx tsc --noEmit
npm test
```
Expected: both clean — 0 type errors, all Jest suites passing (smoke + resolve-local-host + jwt + schemas/auth + resolve-initial-route — 20 tests total across Tasks 2–7).

- [ ] **Step 2: Manual checklist (per the M0 design spec)**

With local Supabase running (`supabase start` at repo root) and the Next dev server running (`npm run dev`, needed for Task 13's signup call), run `npx expo start` in `/mobile` and verify on at least one Android and one iOS target:

1. Fresh signup → lands on onboarding → "Go to Dashboard" → lands on the `(app)` placeholder.
2. Kill and reopen the app → still lands on `(app)` directly (session persisted via AsyncStorage, no re-login).
3. Sign out from the placeholder screen → lands on `/login`.
4. Login with the same seeded internal user from `supabase/seed.sql` → lands on `(app)`.
5. Login with a seeded vendor account from `supabase/seed.sql` → lands on `/vendor-unavailable`.
6. Login with an intentionally wrong password → inline "Invalid email or password", stays on `/login`.

- [ ] **Step 3: Confirm the web deploy is unaffected**

`/mobile` is a sibling directory the root Next.js build never touches, but verify this holds in practice — push and confirm Vercel's next production deploy still succeeds off the same commit (it builds only the root `next build`, oblivious to `/mobile`'s own `package.json`).

Run: `git push origin main`
Then check: `npx vercel ls procuremaster` (from the repo root) — the newest Production deployment should reach `● Ready` with no build errors referencing `/mobile`.

- [ ] **Step 4: Final commit if anything was left uncommitted**

```bash
git status
```
Expected: clean working tree (every task above already committed its own changes). If anything is outstanding, commit it now with a descriptive message before considering M0 done.
