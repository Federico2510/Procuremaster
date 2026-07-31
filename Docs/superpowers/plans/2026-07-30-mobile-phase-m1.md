# ProcureMaster Mobile — Phase M1 (Navigation Shell & Dashboard) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the mobile app's single placeholder screen with a real bottom-tab navigation shell and three role-based dashboards (Procurement Manager, Department Head, Finance Approver), backed by direct Supabase queries, plus a notification bell and a search placeholder.

**Architecture:** Expo Router `Tabs` layout under `app/(app)/`, role-gated per tab (mirrors web's `Sidebar` `NAV_ITEMS` role arrays). Each dashboard variant queries Supabase directly via `@tanstack/react-query` hooks (no Bearer-token backend changes — mirrors every web API route's query logic, reimplemented client-side, same RLS-scoping pattern established in M0's onboarding screen). Sections without real content yet (Pipeline, Approvals, Activity, Requirements, Contracts, Settings, Account, Search) get an explicit "coming in Phase MN" placeholder rather than being hidden — later phases replace the placeholder, they don't add navigation.

**Tech Stack:** Expo Router `Tabs`, `@tanstack/react-query` (new dependency, mirrors web's exact data-fetching library), `lucide-react-native` (new dependency, mirrors web's `lucide-react` icon set for visual parity), existing M0 stack otherwise (NativeWind, TypeScript strict, Jest, `@supabase/supabase-js`).

## Global Constraints

- No changes to the root Next.js app, its API routes, or the database schema in this plan (same as M0) — **except** where M0 already established root `tsconfig.json`/`eslint.config.mjs` config-only changes are permitted to keep `/mobile` isolated from the web toolchain; this plan makes no further root changes of any kind.
- `/mobile` keeps its own `package.json`/`node_modules` — never add an npm/pnpm workspace.
- Shared code from `src/types/` is imported with `import type` only (relative paths), never copied, never imported as a runtime value.
- Every direct-Supabase read query mirrors the exact filter/column logic of its corresponding web API route (cited per task) — do not invent different business logic even if it looks simplifiable; the two must produce identical results for the same data.
- Any Supabase `.update()`/`.insert()`/`.delete()` call MUST include an explicit `.eq()` (or equivalent) filter — PostgREST rejects unfiltered mutations regardless of RLS (discovered in M0; this plan is read-only so it doesn't arise, but the rule still applies to any code touched here).
- Expo Router / React Navigation APIs used here (`Tabs`, tab-hiding via `href: null`) should be verified against the current version's docs before use, per this repo's `mobile/AGENTS.md` standing instruction ("Expo HAS CHANGED — read the exact versioned docs... before writing any code") — check `https://docs.expo.dev/versions/v57.0.0/` (or whatever `expo` version `mobile/package.json` shows at implementation time) if anything in this plan's use of `Tabs` doesn't match what's installed.
- Role names used throughout: `procurement_manager`, `department_head`, `finance_approver` (matches `UserRole` from `src/types/index.ts` and `appMetadata.role` from M0's `AuthProvider`).

---

## File Structure

```
/mobile
  app/(app)/
    _layout.tsx                       # Tabs layout, role-gated (replaces the current Stack)
    index.tsx                          # Dashboard tab — role router (replaces M0's placeholder)
    pipeline.tsx                        # placeholder: "coming in Phase M2"
    approvals.tsx                        # placeholder: "coming in Phase M4"
    activity.tsx                          # placeholder: "coming in Phase M4"
    more/
      index.tsx                            # list: Requirements, Contracts, Settings, Account
      requirements.tsx                       # placeholder: "coming in Phase M2"
      contracts.tsx                            # placeholder: "coming in Phase M4"
      settings.tsx                              # placeholder: "coming in Phase M5"
      account.tsx                                 # placeholder: "coming in Phase M5"
  src/
    components/
      dashboard/
        stat-card.tsx
        pm-dashboard.tsx
        dh-dashboard.tsx
        fa-dashboard.tsx
        pipeline-snapshot-list.tsx
      layout/
        notification-bell.tsx
      ui/
        section-card.tsx
        badge.tsx
        placeholder-screen.tsx
    lib/
      query-client.ts
      sla.ts
      __tests__/sla.test.ts
      queries/
        dashboard.ts
        rfps.ts
        contracts.ts
        activity.ts
        requirements.ts
        approvals.ts
        notifications.ts
```

---

### Task 1: Add `@tanstack/react-query` and wire the QueryClientProvider

**Files:**
- Modify: `mobile/package.json` (via install)
- Create: `mobile/src/lib/query-client.ts`
- Modify: `mobile/app/_layout.tsx`

**Interfaces:**
- Produces: a `queryClient` singleton and a `<QueryProvider>` wrapper every later task's `useQuery` hooks run inside.

- [ ] **Step 1: Install the dependency**

```bash
cd mobile
npm install @tanstack/react-query
```

- [ ] **Step 2: Create the query client**

Create `mobile/src/lib/query-client.ts`:
```ts
import { QueryClient } from '@tanstack/react-query'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 10_000,
    },
  },
})
```

- [ ] **Step 3: Wire the provider into the root layout**

Modify `mobile/app/_layout.tsx`: add the import and wrap `<AuthProvider>` with `<QueryClientProvider>`. The file currently ends with:
```tsx
export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StatusBar style="auto" />
      <AuthProvider>
        <RootNavigation />
      </AuthProvider>
    </SafeAreaProvider>
  )
}
```
Replace it with:
```tsx
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient } from '../src/lib/query-client'

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StatusBar style="auto" />
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <RootNavigation />
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  )
}
```
Add the `QueryClientProvider` import at the top of the file alongside the other imports (do not reorder existing imports).

- [ ] **Step 4: Verify it type-checks**

Run: `cd mobile && npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add mobile/package.json mobile/package-lock.json mobile/src/lib/query-client.ts mobile/app/_layout.tsx
git commit -m "Add react-query and wire QueryClientProvider"
```

---

### Task 2: Port the SLA color helper

**Files:**
- Create: `mobile/src/lib/sla.ts`
- Test: `mobile/src/lib/__tests__/sla.test.ts`

**Interfaces:**
- Produces: `slaColor(slaDueAt: string): 'red' | 'amber' | 'green'` and `SLA_TEXT_CLASSES: Record<'red'|'amber'|'green', string>` — used by Task 17 (FaDashboard).

- [ ] **Step 1: Write the failing tests**

Create `mobile/src/lib/__tests__/sla.test.ts`:
```ts
import { slaColor, SLA_TEXT_CLASSES } from '../sla'

describe('slaColor', () => {
  it('returns red when the due date is in the past', () => {
    const past = new Date(Date.now() - 60_000).toISOString()
    expect(slaColor(past)).toBe('red')
  })

  it('returns amber when due within the next 24 hours', () => {
    const soon = new Date(Date.now() + 60 * 60 * 1000).toISOString()
    expect(slaColor(soon)).toBe('amber')
  })

  it('returns green when due more than 24 hours out', () => {
    const later = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString()
    expect(slaColor(later)).toBe('green')
  })
})

describe('SLA_TEXT_CLASSES', () => {
  it('has a class for every slaColor result', () => {
    expect(SLA_TEXT_CLASSES.red).toBeTruthy()
    expect(SLA_TEXT_CLASSES.amber).toBeTruthy()
    expect(SLA_TEXT_CLASSES.green).toBeTruthy()
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd mobile && npm test -- sla`
Expected: FAIL — `Cannot find module '../sla'`

- [ ] **Step 3: Write the implementation**

Create `mobile/src/lib/sla.ts` (verbatim port of `src/lib/sla.ts` from the web app — same logic, no changes needed for mobile):
```ts
export function slaColor(slaDueAt: string): 'red' | 'amber' | 'green' {
  const dueMs = new Date(slaDueAt).getTime() - Date.now()
  if (dueMs < 0) return 'red'
  if (dueMs < 24 * 60 * 60 * 1000) return 'amber'
  return 'green'
}

export const SLA_TEXT_CLASSES: Record<ReturnType<typeof slaColor>, string> = {
  red: 'text-destructive font-medium',
  amber: 'text-amber-600 font-medium',
  green: 'text-foreground',
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd mobile && npm test -- sla`
Expected: PASS, 4 passed.

- [ ] **Step 5: Commit**

```bash
git add mobile/src/lib/sla.ts mobile/src/lib/__tests__/sla.test.ts
git commit -m "Port SLA color helper to mobile"
```

---

### Task 3: UI primitives — SectionCard, Badge, PlaceholderScreen

**Files:**
- Create: `mobile/src/components/ui/section-card.tsx`
- Create: `mobile/src/components/ui/badge.tsx`
- Create: `mobile/src/components/ui/placeholder-screen.tsx`

**Interfaces:**
- Consumes: `Card` (M0, `mobile/src/components/ui/card.tsx`)
- Produces: `<SectionCard title, action?, children>`, `<Badge tone, children>`, `<PlaceholderScreen title, phase>` — used by every dashboard/placeholder task from here on.

No automated tests — these are simple visual RN components, consistent with M0's approach to `Button`/`TextInput`/`Card`/`ErrorText` (verified manually once used in later tasks).

- [ ] **Step 1: SectionCard**

Create `mobile/src/components/ui/section-card.tsx`:
```tsx
import { View, Text, Pressable } from 'react-native'
import { Card } from './card'

type SectionCardProps = {
  title: string
  actionLabel?: string
  onActionPress?: () => void
  children: React.ReactNode
}

export function SectionCard({ title, actionLabel, onActionPress, children }: SectionCardProps) {
  return (
    <Card className="w-full gap-4 p-6">
      <View className="flex-row items-center justify-between">
        <Text className="text-xl font-bold text-card-foreground">{title}</Text>
        {actionLabel && onActionPress && (
          <Pressable onPress={onActionPress}>
            <Text className="text-sm font-medium text-primary">{actionLabel}</Text>
          </Pressable>
        )}
      </View>
      {children}
    </Card>
  )
}
```

- [ ] **Step 2: Badge**

Create `mobile/src/components/ui/badge.tsx`:
```tsx
import { View, Text } from 'react-native'

type BadgeTone = 'default' | 'success' | 'warning' | 'destructive'

const TONE_CLASSES: Record<BadgeTone, string> = {
  default: 'bg-secondary text-secondary-foreground',
  success: 'bg-green-100 text-green-800',
  warning: 'bg-amber-100 text-amber-800',
  destructive: 'bg-destructive/10 text-destructive',
}

export function Badge({ tone = 'default', children }: { tone?: BadgeTone; children: string }) {
  const classes = TONE_CLASSES[tone].split(' ')
  const bgClass = classes[0]
  const textClass = classes[1]
  return (
    <View className={`self-start rounded-full px-2.5 py-1 ${bgClass}`}>
      <Text className={`text-xs font-medium ${textClass}`}>{children}</Text>
    </View>
  )
}
```

- [ ] **Step 3: PlaceholderScreen**

Create `mobile/src/components/ui/placeholder-screen.tsx`:
```tsx
import { View, Text } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

export function PlaceholderScreen({ title, phase }: { title: string; phase: string }) {
  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <View className="flex-1 items-center justify-center gap-2 px-6">
        <Text className="text-2xl font-bold text-foreground">{title}</Text>
        <Text className="text-center text-muted-foreground">Coming in Phase {phase}.</Text>
      </View>
    </SafeAreaView>
  )
}
```

- [ ] **Step 4: Verify it type-checks**

Run: `cd mobile && npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add mobile/src/components/ui/section-card.tsx mobile/src/components/ui/badge.tsx mobile/src/components/ui/placeholder-screen.tsx
git commit -m "Add SectionCard, Badge, and PlaceholderScreen UI primitives"
```

---

### Task 4: Tab bar shell with role gating

**Files:**
- Modify: `mobile/app/(app)/_layout.tsx`
- Create: `mobile/app/(app)/pipeline.tsx`
- Create: `mobile/app/(app)/approvals.tsx`
- Create: `mobile/app/(app)/activity.tsx`

**Interfaces:**
- Consumes: `useAuth` (M0, `mobile/src/lib/auth/auth-provider.tsx`), `PlaceholderScreen` (Task 3)
- Produces: the 5-tab shell (Dashboard, Pipeline, Approvals, Activity, More) every later screen mounts under. `index.tsx` (Task 18) and `more/index.tsx` (Task 5) are the other two tab targets.

Role visibility (copied from `src/components/layout/sidebar.tsx`'s `NAV_ITEMS`): Dashboard/Pipeline/Approvals/Activity are visible to all three roles; only "More" varies its *contents* by role (handled in Task 5), so the tab itself is always visible.

- [ ] **Step 1: Write the pipeline/approvals/activity placeholder screens**

Create `mobile/app/(app)/pipeline.tsx`:
```tsx
import { PlaceholderScreen } from '../../src/components/ui/placeholder-screen'

export default function PipelineScreen() {
  return <PlaceholderScreen title="Pipeline" phase="M2" />
}
```

Create `mobile/app/(app)/approvals.tsx`:
```tsx
import { PlaceholderScreen } from '../../src/components/ui/placeholder-screen'

export default function ApprovalsScreen() {
  return <PlaceholderScreen title="Approvals" phase="M4" />
}
```

Create `mobile/app/(app)/activity.tsx`:
```tsx
import { PlaceholderScreen } from '../../src/components/ui/placeholder-screen'

export default function ActivityScreen() {
  return <PlaceholderScreen title="Activity" phase="M4" />
}
```

- [ ] **Step 2: Replace the Stack layout with a Tabs layout**

Replace the full contents of `mobile/app/(app)/_layout.tsx` (currently `export default function AppLayout() { return <Stack screenOptions={{ headerShown: false }} /> }`):
```tsx
import { Tabs } from 'expo-router'
import { LayoutDashboard, Kanban, CheckSquare, Activity, MoreHorizontal } from 'lucide-react-native'

export default function AppLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Dashboard',
          tabBarIcon: ({ color, size }) => <LayoutDashboard color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="pipeline"
        options={{
          title: 'Pipeline',
          tabBarIcon: ({ color, size }) => <Kanban color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="approvals"
        options={{
          title: 'Approvals',
          tabBarIcon: ({ color, size }) => <CheckSquare color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="activity"
        options={{
          title: 'Activity',
          tabBarIcon: ({ color, size }) => <Activity color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: 'More',
          tabBarIcon: ({ color, size }) => <MoreHorizontal color={color} size={size} />,
        }}
      />
    </Tabs>
  )
}
```
Note: all three roles see all 5 top-level tabs per the role table in the design spec — only the *contents* of "More" vary by role (Task 5). No `href: null` hiding is needed at this layer.

- [ ] **Step 3: Install the icon package**

```bash
cd mobile
npx expo install lucide-react-native react-native-svg
```
(`lucide-react-native` depends on `react-native-svg` as a peer dependency — `expo install` resolves the compatible version for the installed Expo SDK.)

- [ ] **Step 4: Verify it type-checks**

Run: `cd mobile && npx tsc --noEmit`
Expected: no errors. (This task doesn't yet touch `more/`, which doesn't exist until Task 5 — `Tabs.Screen name="more"` pointing at a not-yet-existing route is fine at the type level; Expo Router resolves screen names against the file tree at runtime, not statically checked by `tsc`.)

- [ ] **Step 5: Commit**

```bash
git add mobile/app/\(app\)/_layout.tsx mobile/app/\(app\)/pipeline.tsx mobile/app/\(app\)/approvals.tsx mobile/app/\(app\)/activity.tsx mobile/package.json mobile/package-lock.json
git commit -m "Replace placeholder Stack with a 5-tab navigation shell"
```

---

### Task 5: "More" tab — index list and its 4 placeholder screens

**Files:**
- Create: `mobile/app/(app)/more/index.tsx`
- Create: `mobile/app/(app)/more/requirements.tsx`
- Create: `mobile/app/(app)/more/contracts.tsx`
- Create: `mobile/app/(app)/more/settings.tsx`
- Create: `mobile/app/(app)/more/account.tsx`

**Interfaces:**
- Consumes: `useAuth` (M0), `PlaceholderScreen` (Task 3)
- Produces: the role-filtered "More" menu — no other task depends on this beyond the tab bar wiring in Task 4.

Role visibility for the "More" menu rows (copied from `sidebar.tsx`'s `NAV_ITEMS`):
- Requirements: `procurement_manager`, `department_head` (not `finance_approver`)
- Contracts: `procurement_manager`, `finance_approver` (not `department_head`)
- Settings: `procurement_manager`, `department_head` (not `finance_approver`)
- Account: all three roles (web's sidebar doesn't list a distinct "Account" — this is a reasonable mobile-only addition for viewing your own profile; visible to everyone)

- [ ] **Step 1: Write the 4 placeholder screens**

Create `mobile/app/(app)/more/requirements.tsx`:
```tsx
import { PlaceholderScreen } from '../../../src/components/ui/placeholder-screen'

export default function RequirementsScreen() {
  return <PlaceholderScreen title="Requirements" phase="M2" />
}
```

Create `mobile/app/(app)/more/contracts.tsx`:
```tsx
import { PlaceholderScreen } from '../../../src/components/ui/placeholder-screen'

export default function ContractsScreen() {
  return <PlaceholderScreen title="Contracts" phase="M4" />
}
```

Create `mobile/app/(app)/more/settings.tsx`:
```tsx
import { PlaceholderScreen } from '../../../src/components/ui/placeholder-screen'

export default function SettingsScreen() {
  return <PlaceholderScreen title="Settings" phase="M5" />
}
```

Create `mobile/app/(app)/more/account.tsx`:
```tsx
import { PlaceholderScreen } from '../../../src/components/ui/placeholder-screen'

export default function AccountScreen() {
  return <PlaceholderScreen title="Account" phase="M5" />
}
```

- [ ] **Step 2: Write the More index list**

Create `mobile/app/(app)/more/index.tsx`:
```tsx
import { View, Text, Pressable } from 'react-native'
import { useRouter } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { ClipboardList, FileText, Settings, UserCircle, ChevronRight } from 'lucide-react-native'
import { useAuth } from '../../../src/lib/auth/auth-provider'

type MoreRow = {
  href: '/more/requirements' | '/more/contracts' | '/more/settings' | '/more/account'
  label: string
  icon: typeof ClipboardList
  roles: Array<'procurement_manager' | 'department_head' | 'finance_approver'>
}

const ROWS: MoreRow[] = [
  {
    href: '/more/requirements',
    label: 'Requirements',
    icon: ClipboardList,
    roles: ['procurement_manager', 'department_head'],
  },
  {
    href: '/more/contracts',
    label: 'Contracts',
    icon: FileText,
    roles: ['procurement_manager', 'finance_approver'],
  },
  {
    href: '/more/settings',
    label: 'Settings',
    icon: Settings,
    roles: ['procurement_manager', 'department_head'],
  },
  {
    href: '/more/account',
    label: 'Account',
    icon: UserCircle,
    roles: ['procurement_manager', 'department_head', 'finance_approver'],
  },
]

export default function MoreScreen() {
  const router = useRouter()
  const { appMetadata } = useAuth()
  const visibleRows = ROWS.filter(
    (row) => appMetadata.role && row.roles.includes(appMetadata.role as (typeof row.roles)[number])
  )

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <View className="px-4 py-4">
        <Text className="mb-4 text-2xl font-bold text-foreground">More</Text>
        {visibleRows.map((row) => {
          const Icon = row.icon
          return (
            <Pressable
              key={row.href}
              onPress={() => router.push(row.href)}
              className="flex-row items-center justify-between border-b border-border py-4"
            >
              <View className="flex-row items-center gap-3">
                <Icon size={20} className="text-muted-foreground" />
                <Text className="text-base text-foreground">{row.label}</Text>
              </View>
              <ChevronRight size={18} className="text-muted-foreground" />
            </Pressable>
          )
        })}
      </View>
    </SafeAreaView>
  )
}
```
Note: `lucide-react-native` icons accept a `color` prop for tinting, not a `className` (NativeWind's `className` support on lucide icons depends on the installed `nativewind`/`lucide-react-native` versions — if `npx tsc --noEmit` or runtime rendering shows the icon color isn't applying via `className`, pass an explicit `color="#64748b"` prop instead; this is a cosmetic detail, not a functional blocker).

- [ ] **Step 3: Verify it type-checks**

Run: `cd mobile && npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add mobile/app/\(app\)/more
git commit -m "Add More tab index and its 4 placeholder screens"
```

---

### Task 6: Dashboard stats query — `useDashboardStats`

**Files:**
- Create: `mobile/src/lib/queries/dashboard.ts`

**Interfaces:**
- Consumes: `supabase` (M0, `mobile/src/lib/supabase/client.ts`), `useAuth` (M0)
- Produces: `useDashboardStats(): UseQueryResult<PmDashboardStats | DhDashboardStats | FaDashboardStats>` — used by Tasks 15-17 (the three dashboard components).

Mirrors `src/app/api/dashboard/stats/route.ts` exactly (all three role branches), reimplemented as direct Supabase queries instead of a fetch call.

- [ ] **Step 1: Write the query module**

Create `mobile/src/lib/queries/dashboard.ts`:
```ts
import { useQuery } from '@tanstack/react-query'
import { supabase } from '../supabase/client'
import { useAuth } from '../auth/auth-provider'

export type PmDashboardStats = {
  role: 'procurement_manager'
  activeRfps: number
  vendorsUnderEvaluation: number
  pendingApprovals: number
  contractsExpiringSoon: number
}

export type DhDashboardStats = {
  role: 'department_head'
  openRequirements: number
  awaitingReview: number
  completedThisMonth: number
}

export type FaDashboardStats = {
  role: 'finance_approver'
  pendingApprovals: number
  approvedThisMonth: number
  rejectedThisMonth: number
  avgDecisionHours: number | null
}

export type DashboardStats = PmDashboardStats | DhDashboardStats | FaDashboardStats

function startOfMonthIso() {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth(), 1).toISOString()
}

async function fetchDhStats(userId: string): Promise<DhDashboardStats> {
  const monthStart = startOfMonthIso()
  const [openRequirements, myRequirements, closedThisMonth] = await Promise.all([
    supabase
      .from('requirements')
      .select('id', { count: 'exact', head: true })
      .eq('raised_by', userId)
      .eq('is_deleted', false)
      .not('status', 'in', '(closed)'),
    supabase
      .from('requirements')
      .select('id, linked_rfp_id')
      .eq('raised_by', userId)
      .eq('is_deleted', false)
      .not('linked_rfp_id', 'is', null),
    supabase
      .from('requirements')
      .select('id', { count: 'exact', head: true })
      .eq('raised_by', userId)
      .eq('status', 'closed')
      .gte('updated_at', monthStart),
  ])

  const linkedRfpIds = (myRequirements.data ?? [])
    .map((r) => r.linked_rfp_id)
    .filter((id): id is string => !!id)

  let awaitingReview = 0
  if (linkedRfpIds.length > 0) {
    const { count } = await supabase
      .from('evaluations')
      .select('id', { count: 'exact', head: true })
      .in('rfp_id', linkedRfpIds)
      .eq('status', 'report_generated')
    awaitingReview = count ?? 0
  }

  return {
    role: 'department_head',
    openRequirements: openRequirements.count ?? 0,
    awaitingReview,
    completedThisMonth: closedThisMonth.count ?? 0,
  }
}

async function fetchFaStats(userId: string): Promise<FaDashboardStats> {
  const monthStart = startOfMonthIso()
  const [pending, approvedThisMonth, rejectedThisMonth, decidedThisMonth] = await Promise.all([
    supabase
      .from('approval_requests')
      .select('id', { count: 'exact', head: true })
      .eq('submitted_to', userId)
      .eq('status', 'pending'),
    supabase
      .from('approval_requests')
      .select('id', { count: 'exact', head: true })
      .eq('submitted_to', userId)
      .eq('status', 'approved')
      .gte('decided_at', monthStart),
    supabase
      .from('approval_requests')
      .select('id', { count: 'exact', head: true })
      .eq('submitted_to', userId)
      .eq('status', 'rejected')
      .gte('decided_at', monthStart),
    supabase
      .from('approval_requests')
      .select('created_at, decided_at')
      .eq('submitted_to', userId)
      .not('decided_at', 'is', null)
      .gte('decided_at', monthStart),
  ])

  const decisions = decidedThisMonth.data ?? []
  const avgDecisionHours =
    decisions.length > 0
      ? decisions.reduce((sum, d) => {
          const diffMs = new Date(d.decided_at as string).getTime() - new Date(d.created_at).getTime()
          return sum + diffMs / (1000 * 60 * 60)
        }, 0) / decisions.length
      : null

  return {
    role: 'finance_approver',
    pendingApprovals: pending.count ?? 0,
    approvedThisMonth: approvedThisMonth.count ?? 0,
    rejectedThisMonth: rejectedThisMonth.count ?? 0,
    avgDecisionHours,
  }
}

async function fetchPmStats(): Promise<PmDashboardStats> {
  const [activeRfps, vendorsUnderEvaluation, pendingApprovals, contractsExpiringSoon] = await Promise.all([
    supabase
      .from('rfps')
      .select('id', { count: 'exact', head: true })
      .eq('is_deleted', false)
      .not('status', 'in', '(contracted,archived)'),
    supabase
      .from('rfp_vendor_entries')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'under_review'),
    supabase.from('approval_requests').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    supabase
      .from('contracts')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'expiring_soon')
      .eq('is_deleted', false),
  ])

  return {
    role: 'procurement_manager',
    activeRfps: activeRfps.count ?? 0,
    vendorsUnderEvaluation: vendorsUnderEvaluation.count ?? 0,
    pendingApprovals: pendingApprovals.count ?? 0,
    contractsExpiringSoon: contractsExpiringSoon.count ?? 0,
  }
}

export function useDashboardStats() {
  const { session, appMetadata } = useAuth()
  const userId = session?.user.id

  return useQuery<DashboardStats>({
    queryKey: ['dashboard-stats', appMetadata.role, userId],
    queryFn: async () => {
      if (appMetadata.role === 'department_head') return fetchDhStats(userId as string)
      if (appMetadata.role === 'finance_approver') return fetchFaStats(userId as string)
      return fetchPmStats()
    },
    enabled: !!appMetadata.role && !!userId,
  })
}
```

- [ ] **Step 2: Verify it type-checks**

Run: `cd mobile && npx tsc --noEmit`
Expected: no errors. (`session.user.id` — verify against the `Session` type from `@supabase/supabase-js` already used elsewhere in `mobile/src/lib/auth/auth-provider.tsx`; if `tsc` reports a mismatch, check that file's existing usage of `session` for the correct property path.)

- [ ] **Step 3: Commit**

```bash
git add mobile/src/lib/queries/dashboard.ts
git commit -m "Add mobile dashboard stats query (all 3 roles, direct Supabase)"
```

---

### Task 7: Recent RFPs query — `useRecentRfps` (PM pipeline snapshot)

**Files:**
- Create: `mobile/src/lib/queries/rfps.ts`

**Interfaces:**
- Produces: `useRecentRfps(limit: number): UseQueryResult<RfpListItem[]>` — used by Task 14 (`pipeline-snapshot-list.tsx`).

Mirrors `src/app/api/rfps/route.ts`'s `GET` handler (unfiltered-by-status branch, since the PM dashboard's pipeline snapshot shows all RFPs, most-recent-first).

- [ ] **Step 1: Write the query module**

Create `mobile/src/lib/queries/rfps.ts`:
```ts
import { useQuery } from '@tanstack/react-query'
import { supabase } from '../supabase/client'
import type { Tables } from '../../../../src/types'

export type RfpListItem = Tables<'rfps'> & { vendor_count: number }

async function fetchRecentRfps(limit: number): Promise<RfpListItem[]> {
  const { data, error } = await supabase
    .from('rfps')
    .select('*, rfp_vendor_entries(count)')
    .eq('is_deleted', false)
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) throw error

  return (data ?? []).map((rfp) => ({
    ...rfp,
    vendor_count: (rfp as { rfp_vendor_entries?: Array<{ count: number }> }).rfp_vendor_entries?.[0]?.count ?? 0,
  }))
}

export function useRecentRfps(limit = 5) {
  return useQuery({
    queryKey: ['recent-rfps', limit],
    queryFn: () => fetchRecentRfps(limit),
  })
}
```

- [ ] **Step 2: Verify it type-checks**

Run: `cd mobile && npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add mobile/src/lib/queries/rfps.ts
git commit -m "Add mobile recent-RFPs query for the pipeline snapshot widget"
```

---

### Task 8: Expiring contracts query — `useExpiringContracts` (PM renewal alerts)

**Files:**
- Create: `mobile/src/lib/queries/contracts.ts`

**Interfaces:**
- Produces: `useExpiringContracts(): UseQueryResult<ContractListItem[]>` — used by Task 15 (`PmDashboard`).

Mirrors `src/app/api/contracts/route.ts`'s `GET` handler filtered to `status=expiring_soon`.

- [ ] **Step 1: Write the query module**

Create `mobile/src/lib/queries/contracts.ts`:
```ts
import { useQuery } from '@tanstack/react-query'
import { supabase } from '../supabase/client'
import type { Tables } from '../../../../src/types'

export type ContractListItem = Tables<'contracts'> & {
  rfps: { title: string } | null
  vendor_accounts: { company_name: string } | null
}

async function fetchExpiringContracts(): Promise<ContractListItem[]> {
  const { data, error } = await supabase
    .from('contracts')
    .select('*, rfps(title), vendor_accounts(company_name)')
    .eq('is_deleted', false)
    .eq('status', 'expiring_soon')
    .order('end_date', { ascending: true })

  if (error) throw error
  return (data ?? []) as ContractListItem[]
}

export function useExpiringContracts() {
  return useQuery({
    queryKey: ['expiring-contracts'],
    queryFn: fetchExpiringContracts,
  })
}
```

- [ ] **Step 2: Verify it type-checks**

Run: `cd mobile && npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add mobile/src/lib/queries/contracts.ts
git commit -m "Add mobile expiring-contracts query for renewal alerts"
```

---

### Task 9: Recent activity query — `useRecentActivity` (PM dashboard)

**Files:**
- Create: `mobile/src/lib/queries/activity.ts`

**Interfaces:**
- Produces: `useRecentActivity(limit: number): UseQueryResult<Tables<'activity_log'>[]>` — used by Task 15 (`PmDashboard`).

Mirrors `src/app/api/activity/route.ts`'s `GET` handler (first page, no entity/date filters, capped to `limit` instead of the web's 50-row page size — the dashboard widget only ever shows the 5 most recent).

- [ ] **Step 1: Write the query module**

Create `mobile/src/lib/queries/activity.ts`:
```ts
import { useQuery } from '@tanstack/react-query'
import { supabase } from '../supabase/client'
import type { Tables } from '../../../../src/types'

async function fetchRecentActivity(limit: number): Promise<Tables<'activity_log'>[]> {
  const { data, error } = await supabase
    .from('activity_log')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) throw error
  return data ?? []
}

export function useRecentActivity(limit = 5) {
  return useQuery({
    queryKey: ['recent-activity', limit],
    queryFn: () => fetchRecentActivity(limit),
  })
}
```

- [ ] **Step 2: Verify it type-checks**

Run: `cd mobile && npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add mobile/src/lib/queries/activity.ts
git commit -m "Add mobile recent-activity query for the PM dashboard"
```

---

### Task 10: My requirements query — `useMyRequirements` (DH dashboard)

**Files:**
- Create: `mobile/src/lib/queries/requirements.ts`

**Interfaces:**
- Produces: `useMyRequirements(limit: number): UseQueryResult<RequirementListItem[]>` — used by Task 16 (`DhDashboard`).

Mirrors `src/app/api/requirements/route.ts`'s `GET` handler, department-head branch (`.eq('raised_by', user.id)`).

- [ ] **Step 1: Write the query module**

Create `mobile/src/lib/queries/requirements.ts`:
```ts
import { useQuery } from '@tanstack/react-query'
import { supabase } from '../supabase/client'
import { useAuth } from '../auth/auth-provider'
import type { Tables } from '../../../../src/types'

export type RequirementListItem = Tables<'requirements'> & {
  profiles: { full_name: string } | null
}

async function fetchMyRequirements(userId: string, limit: number): Promise<RequirementListItem[]> {
  const { data, error } = await supabase
    .from('requirements')
    .select('*, profiles(full_name)')
    .eq('is_deleted', false)
    .eq('raised_by', userId)
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) throw error
  return (data ?? []) as RequirementListItem[]
}

export function useMyRequirements(limit = 5) {
  const { session } = useAuth()
  const userId = session?.user.id

  return useQuery({
    queryKey: ['my-requirements', userId, limit],
    queryFn: () => fetchMyRequirements(userId as string, limit),
    enabled: !!userId,
  })
}
```

- [ ] **Step 2: Verify it type-checks**

Run: `cd mobile && npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add mobile/src/lib/queries/requirements.ts
git commit -m "Add mobile my-requirements query for the DH dashboard"
```

---

### Task 11: Pending approvals query — `usePendingApprovals` (FA dashboard)

**Files:**
- Create: `mobile/src/lib/queries/approvals.ts`

**Interfaces:**
- Produces: `usePendingApprovals(limit: number): UseQueryResult<ApprovalListItem[]>` — used by Task 17 (`FaDashboard`).

Mirrors `src/app/api/approvals/route.ts`'s `GET` handler, finance-approver branch (`.eq('submitted_to', user.id)`, `scope=pending`).

- [ ] **Step 1: Write the query module**

Create `mobile/src/lib/queries/approvals.ts`:
```ts
import { useQuery } from '@tanstack/react-query'
import { supabase } from '../supabase/client'
import { useAuth } from '../auth/auth-provider'
import type { Tables } from '../../../../src/types'

export type ApprovalListItem = Tables<'approval_requests'> & {
  rfps: { title: string } | null
  submitter: { full_name: string } | null
}

async function fetchPendingApprovals(userId: string, limit: number): Promise<ApprovalListItem[]> {
  const { data, error } = await supabase
    .from('approval_requests')
    .select('*, rfps(title), submitter:profiles!submitted_by(full_name)')
    .eq('submitted_to', userId)
    .eq('status', 'pending')
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) throw error
  return (data ?? []) as unknown as ApprovalListItem[]
}

export function usePendingApprovals(limit = 8) {
  const { session } = useAuth()
  const userId = session?.user.id

  return useQuery({
    queryKey: ['pending-approvals', userId, limit],
    queryFn: () => fetchPendingApprovals(userId as string, limit),
    enabled: !!userId,
  })
}
```
Note: the `submitter:profiles!submitted_by(full_name)` aliased-foreign-key syntax is copied verbatim from `src/app/api/approvals/route.ts` — Supabase's PostgREST embedding requires this exact `alias:table!column` form when a table has more than one foreign key to the same target (here, `approval_requests` likely has both `submitted_by` and `decided_by` pointing at `profiles`). Do not simplify this to `profiles(full_name)` — that would be ambiguous and PostgREST would reject it.

- [ ] **Step 2: Verify it type-checks**

Run: `cd mobile && npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add mobile/src/lib/queries/approvals.ts
git commit -m "Add mobile pending-approvals query for the FA dashboard"
```

---

### Task 12: Notifications query — `useNotifications`

**Files:**
- Create: `mobile/src/lib/queries/notifications.ts`

**Interfaces:**
- Consumes: `useAuth` (M0)
- Produces: `useNotifications(): UseQueryResult<Tables<'notifications'>[]>` (polls every 30s), `notificationTabHref(n): '/pipeline' | '/approvals' | '/more/contracts' | '/more/requirements' | null` — used by Task 19 (`notification-bell.tsx`).

Mirrors `src/lib/queries/notifications.ts`'s query (`is_read=false`, most recent 10) but as a direct Supabase query instead of a `fetch('/api/notifications')` call (that route is cookie-gated, unreachable from mobile). The `notificationHref` web helper mapped a notification to a specific entity-detail URL (e.g. `/pipeline/rfp/${id}`); since those detail screens don't exist until M2-M4, this mobile version maps to the relevant **placeholder tab** instead.

- [ ] **Step 1: Write the query module**

Create `mobile/src/lib/queries/notifications.ts`:
```ts
import { useQuery } from '@tanstack/react-query'
import { supabase } from '../supabase/client'
import { useAuth } from '../auth/auth-provider'
import type { Tables } from '../../../../src/types'

type Notification = Tables<'notifications'>

async function fetchNotifications(userId: string): Promise<Notification[]> {
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('recipient_id', userId)
    .eq('is_read', false)
    .order('created_at', { ascending: false })
    .limit(10)

  if (error) throw error
  return data ?? []
}

export function useNotifications() {
  const { session } = useAuth()
  const userId = session?.user.id

  return useQuery({
    queryKey: ['notifications', userId],
    queryFn: () => fetchNotifications(userId as string),
    enabled: !!userId,
    refetchInterval: 30_000,
  })
}

export function notificationTabHref(
  n: Notification
): '/pipeline' | '/approvals' | '/more/contracts' | '/more/requirements' | null {
  switch (n.type) {
    case 'vendor_submitted':
    case 'scoring_complete':
    case 'extraction_failed':
    case 'evaluation_ready':
      return '/pipeline'
    case 'approval_requested':
    case 'approval_sla_warning':
    case 'approval_decided':
      return '/approvals'
    case 'renewal_alert':
      return '/more/contracts'
    case 'requirement_submitted':
      return '/more/requirements'
    default:
      return null
  }
}
```

- [ ] **Step 2: Verify it type-checks**

Run: `cd mobile && npx tsc --noEmit`
Expected: no errors. (Verify `n.type`'s literal values against `Database["public"]["Enums"]["notification_type"]` in `src/types/database.ts` — if `tsc` flags any of the `case` values as not assignable, check that enum for the exact current set of notification types and adjust the `switch` to match; do not silently widen the parameter type to `string` to make an error disappear.)

- [ ] **Step 3: Commit**

```bash
git add mobile/src/lib/queries/notifications.ts
git commit -m "Add mobile notifications query with 30s polling"
```

---

### Task 13: Pipeline snapshot list widget

**Files:**
- Create: `mobile/src/components/dashboard/pipeline-snapshot-list.tsx`

**Interfaces:**
- Consumes: `useRecentRfps` (Task 7), `SectionCard`/`Badge` (Task 3)
- Produces: `<PipelineSnapshotList>` — used by Task 15 (`PmDashboard`).

Redesigns web's `PipelineSnapshot` (an HTML `<table>`, unusable on a narrow screen) as a vertical card list. Tapping a row navigates to the Pipeline tab placeholder (no RFP detail screen exists until M2).

- [ ] **Step 1: Write the component**

Create `mobile/src/components/dashboard/pipeline-snapshot-list.tsx`:
```tsx
import { View, Text, Pressable, ActivityIndicator } from 'react-native'
import { useRouter } from 'expo-router'
import { SectionCard } from '../ui/section-card'
import { useRecentRfps } from '../../lib/queries/rfps'

const STATUS_LABELS: Record<string, string> = {
  requirements_received: 'Requirements Received',
  rfp_created: 'RFP Created',
  vendors_invited: 'Vendors Invited',
  submissions_in: 'Submissions In',
  under_evaluation: 'Under Evaluation',
  shortlisted: 'Shortlisted',
  approval_pending: 'Approval Pending',
  contracted: 'Contracted',
  archived: 'Archived',
}

export function PipelineSnapshotList() {
  const router = useRouter()
  const { data: rfps, isLoading, isError } = useRecentRfps(5)

  return (
    <SectionCard title="Pipeline Snapshot" actionLabel="View all" onActionPress={() => router.push('/pipeline')}>
      {isLoading ? (
        <ActivityIndicator />
      ) : isError ? (
        <Text className="py-4 text-center text-sm text-destructive">Could not load pipeline</Text>
      ) : !rfps || rfps.length === 0 ? (
        <Text className="py-4 text-center text-sm text-muted-foreground">No RFPs yet</Text>
      ) : (
        <View className="gap-2">
          {rfps.map((rfp) => (
            <Pressable
              key={rfp.id}
              onPress={() => router.push('/pipeline')}
              className="rounded border border-border p-3"
            >
              <Text className="text-sm font-medium text-foreground">{rfp.title}</Text>
              <Text className="mt-0.5 text-xs text-muted-foreground">
                {rfp.department} · {STATUS_LABELS[rfp.status] ?? rfp.status} · {rfp.vendor_count} vendor
                {rfp.vendor_count === 1 ? '' : 's'}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
    </SectionCard>
  )
}
```

- [ ] **Step 2: Verify it type-checks**

Run: `cd mobile && npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add mobile/src/components/dashboard/pipeline-snapshot-list.tsx
git commit -m "Add mobile pipeline snapshot list widget"
```

---

### Task 14: Dashboard stat card

**Files:**
- Create: `mobile/src/components/dashboard/stat-card.tsx`

**Interfaces:**
- Produces: `<StatCard label, value, icon, isLoading?>` — used by Tasks 15-17.

Mobile port of `src/components/dashboard/stat-card.tsx`, using a `lucide-react-native` icon component instead of `lucide-react`, and an `ActivityIndicator` instead of a skeleton (no skeleton primitive exists on mobile yet — out of scope to build one just for this).

- [ ] **Step 1: Write the component**

Create `mobile/src/components/dashboard/stat-card.tsx`:
```tsx
import { View, Text, ActivityIndicator } from 'react-native'
import type { LucideIcon } from 'lucide-react-native'

type StatCardProps = {
  label: string
  value: number | string
  icon: LucideIcon
  isLoading?: boolean
}

export function StatCard({ label, value, icon: Icon, isLoading }: StatCardProps) {
  return (
    <View className="w-[48%] rounded border border-border bg-card p-4">
      <View className="mb-2 size-8 items-center justify-center rounded-full bg-primary/10">
        <Icon size={16} color="#225ce0" />
      </View>
      <Text className="text-xs font-medium text-muted-foreground">{label}</Text>
      {isLoading ? (
        <ActivityIndicator className="mt-2" />
      ) : (
        <Text className="mt-1 text-2xl font-bold text-foreground">{value}</Text>
      )}
    </View>
  )
}
```
Note: `color="#225ce0"` is the mobile `primary` token's approximate hex (from `mobile/tailwind.config.js`'s `primary.DEFAULT: 'hsl(225, 73%, 47%)'`, converted to hex since `lucide-react-native`'s `color` prop needs a literal color, not a Tailwind class) — if `tailwind.config.js` has changed this value since M0, recompute the hex from the current HSL instead of using this one verbatim.

- [ ] **Step 2: Verify it type-checks**

Run: `cd mobile && npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add mobile/src/components/dashboard/stat-card.tsx
git commit -m "Add mobile StatCard dashboard widget"
```

---

### Task 15: PM Dashboard

**Files:**
- Create: `mobile/src/components/dashboard/pm-dashboard.tsx`

**Interfaces:**
- Consumes: `useDashboardStats` (Task 6), `useExpiringContracts` (Task 8), `useRecentActivity` (Task 9), `StatCard` (Task 14), `PipelineSnapshotList` (Task 13), `SectionCard` (Task 3)
- Produces: `<PmDashboard>` — used by Task 18 (dashboard role router).

Mobile redesign of `src/components/dashboard/pm-dashboard.tsx`: 4 stat cards in a 2-column wrap (not 4-across — too narrow on a phone), the pipeline snapshot list, a renewal-alerts list, and a recent-activity list.

- [ ] **Step 1: Write the component**

Create `mobile/src/components/dashboard/pm-dashboard.tsx`:
```tsx
import { View, Text, ScrollView, ActivityIndicator } from 'react-native'
import { FileText, Users, CheckSquare, FileClock } from 'lucide-react-native'
import { StatCard } from './stat-card'
import { PipelineSnapshotList } from './pipeline-snapshot-list'
import { SectionCard } from '../ui/section-card'
import { useDashboardStats, type PmDashboardStats } from '../../lib/queries/dashboard'
import { useExpiringContracts } from '../../lib/queries/contracts'
import { useRecentActivity } from '../../lib/queries/activity'

function daysRemaining(endDate: string) {
  return Math.ceil((new Date(endDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
}

export function PmDashboard() {
  const { data: statsData, isLoading: statsLoading } = useDashboardStats()
  const stats = statsData as PmDashboardStats | undefined
  const { data: expiringContracts, isLoading: contractsLoading, isError: contractsError } = useExpiringContracts()
  const { data: recentActivity, isLoading: activityLoading, isError: activityError } = useRecentActivity(5)

  return (
    <ScrollView className="flex-1 bg-background" contentContainerStyle={{ padding: 16, gap: 16 }}>
      <Text className="text-2xl font-bold text-foreground">Dashboard</Text>
      <Text className="-mt-3 text-sm text-muted-foreground">
        Your command centre for the full vendor procurement pipeline.
      </Text>

      <View className="flex-row flex-wrap justify-between gap-y-3">
        <StatCard label="Active RFPs" value={stats?.activeRfps ?? 0} icon={FileText} isLoading={statsLoading} />
        <StatCard
          label="Vendors Under Evaluation"
          value={stats?.vendorsUnderEvaluation ?? 0}
          icon={Users}
          isLoading={statsLoading}
        />
        <StatCard
          label="Pending Approvals"
          value={stats?.pendingApprovals ?? 0}
          icon={CheckSquare}
          isLoading={statsLoading}
        />
        <StatCard
          label="Contracts Expiring Soon"
          value={stats?.contractsExpiringSoon ?? 0}
          icon={FileClock}
          isLoading={statsLoading}
        />
      </View>

      <PipelineSnapshotList />

      <SectionCard title="Renewal Alerts">
        {contractsLoading ? (
          <ActivityIndicator />
        ) : contractsError ? (
          <Text className="py-4 text-center text-sm text-destructive">Could not load contracts</Text>
        ) : !expiringContracts || expiringContracts.length === 0 ? (
          <Text className="py-4 text-center text-sm text-muted-foreground">No contracts expiring soon</Text>
        ) : (
          <View className="gap-2">
            {expiringContracts.map((c) => (
              <View key={c.id} className="rounded border border-amber-200 bg-amber-50 p-3">
                <Text className="text-sm font-medium text-foreground">{c.title}</Text>
                <View className="mt-0.5 flex-row items-center justify-between">
                  <Text className="text-xs text-muted-foreground">
                    {c.vendor_accounts?.company_name ?? 'Unknown vendor'}
                  </Text>
                  <Text className="text-xs font-medium text-amber-700">{daysRemaining(c.end_date)} days left</Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </SectionCard>

      <SectionCard title="Recent Activity">
        {activityLoading ? (
          <ActivityIndicator />
        ) : activityError ? (
          <Text className="py-4 text-center text-sm text-destructive">Could not load activity</Text>
        ) : !recentActivity || recentActivity.length === 0 ? (
          <Text className="py-4 text-center text-sm text-muted-foreground">No activity recorded yet</Text>
        ) : (
          <View className="gap-2">
            {recentActivity.map((entry) => (
              <View key={entry.id} className="border-b border-border pb-2 last:border-0">
                <Text className="text-sm text-foreground">{entry.description}</Text>
                <Text className="text-xs text-muted-foreground">{new Date(entry.created_at).toLocaleString()}</Text>
              </View>
            ))}
          </View>
        )}
      </SectionCard>
    </ScrollView>
  )
}
```
Note: `activity_log.description` — verify this column name against `Tables<'activity_log'>` in `src/types/database.ts`; the web component (`src/components/dashboard/pm-dashboard.tsx`) reads `entry.description`, so this should match, but confirm before assuming.

- [ ] **Step 2: Verify it type-checks**

Run: `cd mobile && npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add mobile/src/components/dashboard/pm-dashboard.tsx
git commit -m "Add mobile PM dashboard"
```

---

### Task 16: DH Dashboard

**Files:**
- Create: `mobile/src/components/dashboard/dh-dashboard.tsx`

**Interfaces:**
- Consumes: `useDashboardStats` (Task 6), `useMyRequirements` (Task 10), `StatCard` (Task 14), `SectionCard`/`Badge` (Task 3)
- Produces: `<DhDashboard>` — used by Task 18.

- [ ] **Step 1: Write the component**

Create `mobile/src/components/dashboard/dh-dashboard.tsx`:
```tsx
import { View, Text, ScrollView, ActivityIndicator } from 'react-native'
import { ClipboardList, Eye, CheckCircle2 } from 'lucide-react-native'
import { StatCard } from './stat-card'
import { SectionCard } from '../ui/section-card'
import { Badge } from '../ui/badge'
import { useDashboardStats, type DhDashboardStats } from '../../lib/queries/dashboard'
import { useMyRequirements } from '../../lib/queries/requirements'

const STATUS_TONE: Record<string, 'default' | 'success' | 'warning'> = {
  draft: 'default',
  submitted: 'warning',
  in_progress: 'warning',
  vendor_selected: 'success',
  closed: 'success',
}

const STATUS_LABEL: Record<string, string> = {
  draft: 'Draft',
  submitted: 'Submitted',
  in_progress: 'In Progress',
  vendor_selected: 'Vendor Selected',
  closed: 'Closed',
}

export function DhDashboard() {
  const { data: statsData, isLoading: statsLoading } = useDashboardStats()
  const stats = statsData as DhDashboardStats | undefined
  const { data: requirements, isLoading, isError } = useMyRequirements(5)

  return (
    <ScrollView className="flex-1 bg-background" contentContainerStyle={{ padding: 16, gap: 16 }}>
      <Text className="text-2xl font-bold text-foreground">Dashboard</Text>
      <Text className="-mt-3 text-sm text-muted-foreground">
        Track the requirements you&apos;ve raised and review vendor evaluations.
      </Text>

      <View className="flex-row flex-wrap justify-between gap-y-3">
        <StatCard
          label="My Open Requirements"
          value={stats?.openRequirements ?? 0}
          icon={ClipboardList}
          isLoading={statsLoading}
        />
        <StatCard label="Awaiting My Review" value={stats?.awaitingReview ?? 0} icon={Eye} isLoading={statsLoading} />
        <StatCard
          label="Completed This Month"
          value={stats?.completedThisMonth ?? 0}
          icon={CheckCircle2}
          isLoading={statsLoading}
        />
      </View>

      <SectionCard title="My Requirements">
        {isLoading ? (
          <ActivityIndicator />
        ) : isError ? (
          <Text className="py-4 text-center text-sm text-destructive">Could not load requirements</Text>
        ) : !requirements || requirements.length === 0 ? (
          <Text className="py-4 text-center text-sm text-muted-foreground">
            You haven&apos;t raised any requirements yet.
          </Text>
        ) : (
          <View className="gap-2">
            {requirements.map((req) => (
              <View key={req.id} className="flex-row items-center justify-between rounded border border-border p-3">
                <View className="flex-1 pr-2">
                  <Text className="text-sm font-medium text-foreground">{req.title}</Text>
                  <Text className="text-xs text-muted-foreground">{req.department}</Text>
                </View>
                <Badge tone={STATUS_TONE[req.status] ?? 'default'}>{STATUS_LABEL[req.status] ?? req.status}</Badge>
              </View>
            ))}
          </View>
        )}
      </SectionCard>
    </ScrollView>
  )
}
```

- [ ] **Step 2: Verify it type-checks**

Run: `cd mobile && npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add mobile/src/components/dashboard/dh-dashboard.tsx
git commit -m "Add mobile DH dashboard"
```

---

### Task 17: FA Dashboard

**Files:**
- Create: `mobile/src/components/dashboard/fa-dashboard.tsx`

**Interfaces:**
- Consumes: `useDashboardStats` (Task 6), `usePendingApprovals` (Task 11), `StatCard` (Task 14), `SectionCard` (Task 3), `slaColor`/`SLA_TEXT_CLASSES` (Task 2)
- Produces: `<FaDashboard>` — used by Task 18.

- [ ] **Step 1: Write the component**

Create `mobile/src/components/dashboard/fa-dashboard.tsx`:
```tsx
import { View, Text, ScrollView, ActivityIndicator } from 'react-native'
import { Clock, CheckCircle2, XCircle, Timer } from 'lucide-react-native'
import { StatCard } from './stat-card'
import { SectionCard } from '../ui/section-card'
import { useDashboardStats, type FaDashboardStats } from '../../lib/queries/dashboard'
import { usePendingApprovals } from '../../lib/queries/approvals'
import { slaColor, SLA_TEXT_CLASSES } from '../../lib/sla'

function formatHours(hours: number | null) {
  if (hours === null) return '—'
  if (hours < 24) return `${hours.toFixed(1)}h`
  return `${(hours / 24).toFixed(1)}d`
}

export function FaDashboard() {
  const { data: statsData, isLoading: statsLoading } = useDashboardStats()
  const stats = statsData as FaDashboardStats | undefined
  const { data: pending, isLoading, isError } = usePendingApprovals(8)

  return (
    <ScrollView className="flex-1 bg-background" contentContainerStyle={{ padding: 16, gap: 16 }}>
      <Text className="text-2xl font-bold text-foreground">Dashboard</Text>
      <Text className="-mt-3 text-sm text-muted-foreground">Review vendor selections awaiting your approval.</Text>

      <View className="flex-row flex-wrap justify-between gap-y-3">
        <StatCard label="Pending Approvals" value={stats?.pendingApprovals ?? 0} icon={Clock} isLoading={statsLoading} />
        <StatCard
          label="Approved This Month"
          value={stats?.approvedThisMonth ?? 0}
          icon={CheckCircle2}
          isLoading={statsLoading}
        />
        <StatCard
          label="Rejected This Month"
          value={stats?.rejectedThisMonth ?? 0}
          icon={XCircle}
          isLoading={statsLoading}
        />
        <StatCard
          label="Avg Decision Time"
          value={formatHours(stats?.avgDecisionHours ?? null)}
          icon={Timer}
          isLoading={statsLoading}
        />
      </View>

      <SectionCard title="Pending Approvals">
        {isLoading ? (
          <ActivityIndicator />
        ) : isError ? (
          <Text className="py-4 text-center text-sm text-destructive">Could not load approvals</Text>
        ) : !pending || pending.length === 0 ? (
          <Text className="py-4 text-center text-sm text-muted-foreground">No pending approvals.</Text>
        ) : (
          <View className="gap-2">
            {pending.map((approval) => (
              <View key={approval.id} className="flex-row items-center justify-between rounded border border-border p-3">
                <View className="flex-1 pr-2">
                  <Text className="text-sm font-medium text-foreground">{approval.rfps?.title ?? 'RFP'}</Text>
                  <Text className="text-xs text-muted-foreground">
                    Submitted by {approval.submitter?.full_name ?? 'Unknown'}
                  </Text>
                </View>
                <Text className={`text-xs ${SLA_TEXT_CLASSES[slaColor(approval.sla_due_at)]}`}>
                  Due {new Date(approval.sla_due_at).toLocaleDateString()}
                </Text>
              </View>
            ))}
          </View>
        )}
      </SectionCard>
    </ScrollView>
  )
}
```
Note: `SLA_TEXT_CLASSES` values are web Tailwind classes (`'text-destructive font-medium'` etc.) — these are valid NativeWind classes too since M0 already ported the same color tokens (`destructive`, etc.) into `mobile/tailwind.config.js`. Confirm `text-amber-600` (used in the `amber` tone) resolves correctly under NativeWind — it's a default Tailwind color, not a custom token, so it should work without any config change, but verify visually once this screen renders (Task 21).

- [ ] **Step 2: Verify it type-checks**

Run: `cd mobile && npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add mobile/src/components/dashboard/fa-dashboard.tsx
git commit -m "Add mobile FA dashboard"
```

---

### Task 18: Dashboard role router (replaces the M0 placeholder)

**Files:**
- Modify: `mobile/app/(app)/index.tsx`

**Interfaces:**
- Consumes: `useAuth` (M0), `PmDashboard`/`DhDashboard`/`FaDashboard` (Tasks 15-17)
- Produces: the real Dashboard tab content.

Mirrors `src/app/(dashboard)/dashboard/page.tsx`'s role branching, reading `appMetadata.role` from context instead of decoding a server-side session.

- [ ] **Step 1: Replace the placeholder**

Replace the full contents of `mobile/app/(app)/index.tsx` (currently the M0 "You're in — ProcureMaster" placeholder with a Sign Out button):
```tsx
import { PmDashboard } from '../../src/components/dashboard/pm-dashboard'
import { DhDashboard } from '../../src/components/dashboard/dh-dashboard'
import { FaDashboard } from '../../src/components/dashboard/fa-dashboard'
import { useAuth } from '../../src/lib/auth/auth-provider'

export default function DashboardScreen() {
  const { appMetadata } = useAuth()

  if (appMetadata.role === 'department_head') {
    return <DhDashboard />
  }

  if (appMetadata.role === 'finance_approver') {
    return <FaDashboard />
  }

  return <PmDashboard />
}
```
Note: the M0 placeholder's Sign Out button is intentionally removed here — Sign Out belongs on the Account screen (`more/account.tsx`, still a placeholder in this phase) or Settings, not on the Dashboard tab. If manual verification (Task 21) turns up no way to sign out at all until Account/Settings gets real content in a later phase, that's an acceptable, explicitly noted gap for M1 — do not add an ad-hoc sign-out button to the dashboard to work around it.

- [ ] **Step 2: Verify it type-checks**

Run: `cd mobile && npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add mobile/app/\(app\)/index.tsx
git commit -m "Replace dashboard placeholder with the real role-based router"
```

---

### Task 19: Notification bell

**Files:**
- Create: `mobile/src/components/layout/notification-bell.tsx`
- Modify: `mobile/src/components/dashboard/pm-dashboard.tsx`, `dh-dashboard.tsx`, `fa-dashboard.tsx`

**Interfaces:**
- Consumes: `useNotifications`, `notificationTabHref` (Task 12)
- Produces: `<NotificationBell>` — mounted in each dashboard variant's header row (not `_layout.tsx` — see Step 2).

A bell icon with an unread-count badge; tapping it opens a simple full-screen modal (not a third-party bottom-sheet library — keeps this task dependency-free) listing notifications, each tappable to the section's placeholder tab per `notificationTabHref`.

- [ ] **Step 1: Write the component**

Create `mobile/src/components/layout/notification-bell.tsx`:
```tsx
import { useState } from 'react'
import { View, Text, Pressable, Modal, FlatList } from 'react-native'
import { useRouter } from 'expo-router'
import { Bell, X } from 'lucide-react-native'
import { useNotifications, notificationTabHref } from '../../lib/queries/notifications'

export function NotificationBell() {
  const [open, setOpen] = useState(false)
  const router = useRouter()
  const { data: notifications } = useNotifications()
  const unreadCount = notifications?.length ?? 0

  return (
    <>
      <Pressable onPress={() => setOpen(true)} className="relative p-2">
        <Bell size={22} color="#0f172a" />
        {unreadCount > 0 && (
          <View className="absolute right-1 top-1 min-w-[16px] items-center justify-center rounded-full bg-destructive px-1">
            <Text className="text-[10px] font-bold text-destructive-foreground">
              {unreadCount > 9 ? '9+' : unreadCount}
            </Text>
          </View>
        )}
      </Pressable>

      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <View className="flex-1 bg-background pt-16">
          <View className="flex-row items-center justify-between border-b border-border px-4 pb-4">
            <Text className="text-xl font-bold text-foreground">Notifications</Text>
            <Pressable onPress={() => setOpen(false)}>
              <X size={22} color="#0f172a" />
            </Pressable>
          </View>
          <FlatList
            data={notifications ?? []}
            keyExtractor={(item) => item.id}
            contentContainerStyle={{ padding: 16, gap: 12 }}
            ListEmptyComponent={
              <Text className="py-8 text-center text-sm text-muted-foreground">No new notifications</Text>
            }
            renderItem={({ item }) => {
              const href = notificationTabHref(item)
              return (
                <Pressable
                  onPress={() => {
                    setOpen(false)
                    if (href) router.push(href)
                  }}
                  className="border-b border-border pb-3"
                >
                  <Text className="text-sm font-medium text-foreground">{item.title}</Text>
                  <Text className="mt-0.5 text-xs text-muted-foreground">{item.body}</Text>
                  <Text className="mt-1 text-xs text-muted-foreground">
                    {new Date(item.created_at).toLocaleString()}
                  </Text>
                </Pressable>
              )
            }}
          />
        </View>
      </Modal>
    </>
  )
}
```
Note: bell/close icon colors are hardcoded (`#0f172a`, matching mobile's `foreground` HSL token converted to hex) rather than driven by `className`, same reasoning as Task 14's `StatCard` — `lucide-react-native` icons take a `color` prop, not Tailwind classes. Recompute the hex if `mobile/tailwind.config.js`'s `foreground` token has changed since M0.

- [ ] **Step 2: Mount it in the dashboard header row**

`mobile/app/(app)/_layout.tsx` stays exactly as Task 4 left it (`headerShown: false` — Expo Router's own native header is not used anywhere in this phase, since every screen already renders its own in-body heading, e.g. `PlaceholderScreen`'s `<Text>{title}</Text>`). Do not modify `_layout.tsx` in this task.

Instead, mount the bell only where it's relevant: inside each of the three dashboard components' own header row. In each of `pm-dashboard.tsx`, `dh-dashboard.tsx`, `fa-dashboard.tsx` (Tasks 15-17), change the top `<Text className="text-2xl font-bold text-foreground">Dashboard</Text>` line to sit inside a row alongside the bell:
```tsx
<View className="flex-row items-center justify-between">
  <Text className="text-2xl font-bold text-foreground">Dashboard</Text>
  <NotificationBell />
</View>
```
Add `import { NotificationBell } from '../layout/notification-bell'` to each of the three dashboard files.

- [ ] **Step 3: Verify it type-checks**

Run: `cd mobile && npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add mobile/src/components/layout/notification-bell.tsx mobile/src/components/dashboard/pm-dashboard.tsx mobile/src/components/dashboard/dh-dashboard.tsx mobile/src/components/dashboard/fa-dashboard.tsx
git commit -m "Add notification bell to the dashboard header"
```

---

### Task 20: Search placeholder

**Files:**
- Create: `mobile/app/(app)/search.tsx`
- Modify: `mobile/src/components/dashboard/pm-dashboard.tsx`, `dh-dashboard.tsx`, `fa-dashboard.tsx`

**Interfaces:**
- Consumes: `PlaceholderScreen` (Task 3)
- Produces: a `/search` route reachable from a header icon (not a `Tabs.Screen` — see Step 2), matching web's own current stub state.

The design spec calls for a Search entry point; web's own `/search` page is itself just a stub ("Full-text search wires up in a later phase"), so mobile matches that exactly rather than building ahead of the web app.

- [ ] **Step 1: Write the placeholder screen**

Create `mobile/app/(app)/search.tsx`:
```tsx
import { PlaceholderScreen } from '../../src/components/ui/placeholder-screen'

export default function SearchScreen() {
  return <PlaceholderScreen title="Search" phase="a later phase (matches the web app's current stub)" />
}
```

- [ ] **Step 2: Add it as a 6th tab**

This pushes the tab bar to 6 items, one over the design spec's stated 5-tab comfort limit. Rather than crowd the bottom bar further, add Search as a header-left icon next to the notification bell pattern established in Task 19, not as a `Tabs.Screen`. In `mobile/app/(app)/_layout.tsx`, Search doesn't need a `Tabs.Screen` entry at all — instead, add a search icon button to each dashboard's header row (same row as the `NotificationBell` from Task 19) that navigates to `/search`:

In each of `pm-dashboard.tsx`, `dh-dashboard.tsx`, `fa-dashboard.tsx`, extend the header row from Task 19:
```tsx
import { useRouter } from 'expo-router'
import { Search } from 'lucide-react-native'
// ...
const router = useRouter()
// ...
<View className="flex-row items-center justify-between">
  <Text className="text-2xl font-bold text-foreground">Dashboard</Text>
  <View className="flex-row items-center gap-1">
    <Pressable onPress={() => router.push('/search')} className="p-2">
      <Search size={22} color="#0f172a" />
    </Pressable>
    <NotificationBell />
  </View>
</View>
```
(Add `Pressable` to each file's `react-native` import line if not already imported.)

- [ ] **Step 3: Verify it type-checks**

Run: `cd mobile && npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add mobile/app/\(app\)/search.tsx mobile/src/components/dashboard/pm-dashboard.tsx mobile/src/components/dashboard/dh-dashboard.tsx mobile/src/components/dashboard/fa-dashboard.tsx
git commit -m "Add search placeholder screen, reachable from the dashboard header"
```

---

### Task 21: Full verification and manual device checklist

**Files:** none (verification only)

- [ ] **Step 1: Run the full automated suite**

```bash
cd mobile
npx tsc --noEmit
npm test
```
Expected: both clean — 0 type errors, all Jest suites passing (M0's 6 suites/49 tests plus this phase's new `sla.test.ts`, 4 more tests — 53 total).

- [ ] **Step 2: Regenerate Expo Router's typed-routes cache and re-check**

M0 discovered that `mobile/.expo/types/router.d.ts` only reflects routes that exist on disk at the time it was generated, and can go stale/absent across sessions. Regenerate it and re-verify:
```bash
cd mobile
npx expo start
```
Let it run long enough to print "Waiting on http://localhost:8081", then stop it (Ctrl+C). Re-run `npx tsc --noEmit` — it should still be clean, and this time route-string literals (`/pipeline`, `/approvals`, `/more/contracts`, etc.) are actually type-checked against the real file tree, not silently skipped.

- [ ] **Step 3: Manual checklist on a real device (per the design spec — this is what caught all of M0's real bugs)**

With local Supabase running (`supabase start`) and the Next dev server running (`npm run dev`, only needed if any mobile screen still calls a web API route — this phase's queries are all direct-Supabase, so it may not be strictly required, but keep it running for parity with prior sessions), run `npx expo start` in `/mobile` and verify on a real device via Expo Go:

1. Log in as `pm@acme-demo.test` / `Password123!` — Dashboard shows the PM variant with real counts (not stuck on loading, not all zeros unless the seeded data is genuinely empty).
2. Log in as `dept-head@acme-demo.test` / `Password123!` — Dashboard shows the DH variant.
3. Log in as `finance@acme-demo.test` / `Password123!` — Dashboard shows the FA variant.
4. For each of the 3 logins, confirm the "More" tab shows only the rows that role should see (PM: all 4; DH: Requirements, Settings, Account — no Contracts; FA: Contracts, Account — no Requirements, no Settings).
5. Tap into Pipeline, Approvals, Activity, and each "More" row — confirm each renders its placeholder text, no crash, no blank screen.
6. Tap the Search icon — confirm the placeholder renders.
7. Tap the notification bell — confirm it opens (even if empty, given no notifications may exist yet for these test accounts) and closes without crashing.
8. If any dashboard widget shows an error state ("Could not load X") instead of real data, check that seed data actually has rows for that query (e.g., the PM's Renewal Alerts list is legitimately empty if no `contracts` rows with `status = 'expiring_soon'` exist yet in the seeded database) before treating it as a bug.

- [ ] **Step 4: Push**

```bash
git push
```
(This repo's established flow per M0: work happens on a feature branch/worktree with a PR, not directly on `main` — confirm which branch this plan executed on before pushing, and open/update a PR rather than pushing straight to `main` if a fresh branch was used.)
