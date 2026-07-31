# ProcureMaster Mobile — Phase M1 Design (Navigation Shell & Dashboard)

## Context

Phase M0 (scaffold & auth) is complete and merged to `main`. The mobile app now has working login, signup, onboarding, reset-password, and a role-based routing guard, but everything past login is a single placeholder screen. Phase M1 builds the real navigation shell and the first substantive screen: the role-based dashboard, plus notifications and a search stub.

Per the M0 design doc's roadmap, M1 covers: **navigation shell, dashboard, notifications, search**. This document specs all of M1 as one phase — the four pieces are tightly coupled (the dashboard needs the nav shell to live inside; notifications need a place in that shell) and none is large enough alone to warrant its own phase.

**Decisions made with the user during brainstorming:**
- Navigation pattern: bottom tab bar (not a drawer/hamburger menu) — standard mobile pattern, faster with a thumb.
- Tab scope: build the *full* navigation shell now, including tabs for sections whose real content ships in later phases (Pipeline in M2, Approvals/Activity in M4, Requirements/Contracts/Settings in M2/M4/M5). Those tabs show an explicit "coming in phase X" placeholder — later phases replace the placeholder, they don't add navigation.
- Dashboard scope: all three role variants (Procurement Manager, Department Head, Finance Approver) in this phase, not just PM.
- Data source: mobile queries Supabase **directly** (same RLS-scoped pattern established in M0's onboarding screen), rather than adding Bearer-token support to the existing cookie-gated Next.js API routes. This duplicates some query logic between web and mobile but requires zero backend changes, consistent with every prior phase.

## Scope

**In scope:**
- Bottom tab bar shell: Dashboard, Pipeline, Approvals, Activity, More — each tab hidden per role exactly like the web sidebar's `NAV_ITEMS` role gating (`src/components/layout/sidebar.tsx`)
- "More" tab: a simple list screen linking to Requirements, Contracts, Settings, Account (each a placeholder for now, gated by role the same way)
- Three role-based dashboards (PM, DH, FA), each with its stat cards and its one list widget, redesigned for mobile (cards/lists, not the web's tables/grids)
- Notification bell with unread-count badge and a list (bottom sheet), polling every 30s — matches the interval already used by web's `useNotifications` (`src/lib/queries/notifications.ts:17`)
- Search: a placeholder screen ("Search wires up in a later phase") — mirrors the web app's own current stub (`src/app/(dashboard)/search/page.tsx`), so mobile isn't behind an unbuilt web feature
- `@tanstack/react-query` added to mobile, mirroring web's data-fetching pattern (loading/error states, the 30s notification poll) rather than hand-rolling equivalent state management

**Explicitly out of scope for M1** (later phases): real Pipeline/Requirements/Approvals/Contracts/Activity/Settings content — M1 only builds the shell and placeholders for these; RFP/vendor/contract detail screens; real full-text search; push notifications (still polling only, per M0's decision).

## Architecture

### Directory structure

```
/mobile/app/(app)/
  _layout.tsx                  # Tab.Navigator: 5 tabs, role-filtered
  index.tsx                    # Dashboard tab — role router (Pm/Dh/Fa)
  pipeline.tsx                  # placeholder: "Pipeline — coming in Phase M2"
  approvals.tsx                 # placeholder: "Approvals — coming in Phase M4"
  activity.tsx                   # placeholder: "Activity — coming in Phase M4"
  more/
    index.tsx                    # list: Requirements, Contracts, Settings, Account
    requirements.tsx              # placeholder: "coming in Phase M2"
    contracts.tsx                  # placeholder: "coming in Phase M4"
    settings.tsx                    # placeholder: "coming in Phase M5"
    account.tsx                      # placeholder: "coming in Phase M5"

/mobile/src/
  components/
    dashboard/
      stat-card.tsx              # mobile port of src/components/dashboard/stat-card.tsx
      pm-dashboard.tsx             # 4 stat cards + pipeline-snapshot-as-list + renewal alerts + recent activity
      dh-dashboard.tsx              # 3 stat cards + my-requirements-as-list
      fa-dashboard.tsx               # 4 stat cards + pending-approvals-as-list
      pipeline-snapshot-list.tsx      # web's table (pipeline-snapshot.tsx) redesigned as a card list
    layout/
      tab-bar-icon.tsx             # small helper mapping route name -> lucide icon (react-native equivalent)
      notification-bell.tsx          # badge + bottom-sheet trigger
    ui/
      section-card.tsx              # generic bordered card shell for dashboard widgets (mirrors web's repeated `rounded border border-border bg-card p-6 shadow-sm`)
      badge.tsx                      # small status/SLA badge, mobile port of web's StatusBadge
      placeholder-screen.tsx         # "X — coming in Phase MN" reusable placeholder
  lib/
    queries/
      dashboard.ts                 # useDashboardStats() — direct Supabase queries per role, react-query wrapped
      contracts.ts                  # useExpiringContracts() — direct Supabase query (PM renewal alerts only)
      activity.ts                    # useRecentActivity(limit) — direct Supabase query
      requirements.ts                 # useMyRequirements(limit) — direct Supabase query (DH only)
      approvals.ts                     # usePendingApprovals(limit) — direct Supabase query (FA only)
      rfps.ts                           # useRecentRfps(limit) — direct Supabase query (PM pipeline snapshot)
      notifications.ts                  # useNotifications() — direct Supabase query, refetchInterval 30000
    query-client.ts                     # shared QueryClient instance + provider
```

### Tab bar and role gating

`mobile/app/(app)/_layout.tsx` becomes an Expo Router `Tabs` layout (not the current bare `Stack`). Each `Tabs.Screen` reads `appMetadata.role` from `useAuth()` (already available from M0) and sets `href: null` to hide a tab the current role can't see — same visibility rules as web's `NAV_ITEMS.roles` arrays, copied 1:1:

| Tab | PM | DH | FA |
|---|---|---|---|
| Dashboard | ✓ | ✓ | ✓ |
| Pipeline | ✓ | ✓ | ✓ |
| Approvals | ✓ | ✓ | ✓ |
| Activity | ✓ | ✓ | ✓ |
| More → Requirements | ✓ | ✓ | — |
| More → Contracts | ✓ | — | ✓ |
| More → Settings | ✓ | ✓ | — |

("More" itself is always visible; its *contents* are filtered.)

### Dashboard data layer

Each web API route's query logic (`src/app/api/dashboard/stats/route.ts`, `src/app/api/contracts/route.ts` filtered to `expiring_soon`, etc.) is reimplemented as a direct Supabase query in `mobile/src/lib/queries/*.ts`, wrapped in a `useQuery` hook (from the newly-added `@tanstack/react-query`). Example shape for the PM stats query:

```ts
export function useDashboardStats() {
  const { appMetadata } = useAuth()
  return useQuery({
    queryKey: ['dashboard-stats', appMetadata.role],
    queryFn: () => fetchStatsForRole(appMetadata),
    enabled: !!appMetadata.role,
  })
}
```

`fetchStatsForRole` branches on `appMetadata.role` and issues the same counting queries the web route does (e.g. `supabase.from('rfps').select('id', { count: 'exact', head: true }).eq('status', ...)`), scoped automatically by RLS to the caller's org — no `.eq('org_id', ...)` needed for reads (matches `org_read`'s policy, same as every other mobile query so far), but **updates still need an explicit `.eq()` filter** per the PostgREST requirement discovered during M0 (this phase is read-only, so it doesn't come up, but the pattern is documented for whoever writes M2+).

### Widget redesign for mobile

Web's `PipelineSnapshot` and the DH/FA list widgets render HTML `<table>`s — unusable on a narrow phone screen. Each becomes a vertical list of `SectionCard`-wrapped rows instead: title + department/company on one line, a status `Badge` and a relative timestamp below. Tapping a row navigates to the relevant tab's placeholder (e.g. tapping a pipeline row goes to the Pipeline tab, not a nonexistent RFP detail screen) rather than a specific entity page.

### Notifications

`notification-bell.tsx` shows an icon with a small numeric badge (unread count) in the tab bar area or a top header; tapping it opens a bottom sheet (`@gorhom/bottom-sheet` or a simple full-screen modal if adding that dependency is undesirable — implementation detail, decided during coding) listing notifications with the same 30s poll as web. Tapping a notification whose `notificationHref`-equivalent type maps to a not-yet-built detail screen navigates to that section's placeholder tab instead (e.g. `approval_requested` → Approvals tab), rather than a specific entity ID that doesn't have a screen yet.

## Error handling

Consistent with M0's established pattern: every direct Supabase query surfaces a real error state (not a silent failure) via react-query's own `error`/`isError` — dashboards show an inline "Could not load [X]" message per widget (not a full-screen crash) if one query fails, so a single broken widget doesn't take down the whole dashboard. No retry-loop or offline-queueing logic in this phase — out of scope until it's needed.

## Testing

Pure logic gets Jest unit tests, matching M0's established convention: the role→dashboard-component selector, the notification-type→tab-route mapper, and any date/status-label formatting helpers ported from web. The dashboard widgets and tab bar themselves have no automated test (no RN component-testing infra exists yet, same as M0) — verified manually via Expo Go against local Supabase, following the same real-device verification process used for M0 (which is what actually caught M0's three real bugs).

## Manual verification checklist (for the end of M1)

1. Log in as each of the three seeded roles (`pm@acme-demo.test`, `dept-head@acme-demo.test`, `finance@acme-demo.test`) — confirm the correct dashboard variant renders with real counts (not zeros/loading forever).
2. Confirm tab visibility matches the role table above for all three accounts.
3. Tap into Pipeline/Approvals/Activity/More sub-items — confirm each shows its placeholder, not a crash.
4. Trigger a notification (e.g. via an existing web-side action that creates one) and confirm it appears within 30s and the badge count updates.
5. Confirm the Search tab shows its placeholder.
