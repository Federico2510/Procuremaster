import { resolveRedirect, type RedirectTarget } from '../resolve-redirect'
import type { InitialRoute } from '../resolve-initial-route'

const SCREENS: Record<string, string[]> = {
  '(auth)/login': ['(auth)', 'login'],
  '(auth)/signup': ['(auth)', 'signup'],
  '(auth)/onboarding': ['(auth)', 'onboarding'],
  '(auth)/reset-password': ['(auth)', 'reset-password'],
  '(auth)/reset-password-confirm': ['(auth)', 'reset-password-confirm'],
  '(app)/index': ['(app)', 'index'],
  'vendor-unavailable': ['vendor-unavailable'],
}

type Case = [screen: keyof typeof SCREENS, target: InitialRoute, expected: RedirectTarget | null]

// Full 7 screens x 3 targets matrix.
const CASES: Case[] = [
  // Unauthenticated (or a session whose claims are missing, i.e. a deactivated
  // account): bounce off every screen outside the auth group, leave every
  // auth-group screen alone so login/signup/reset flows are reachable.
  ['(auth)/login', '/login', null],
  ['(auth)/signup', '/login', null],
  ['(auth)/onboarding', '/login', null],
  ['(auth)/reset-password', '/login', null],
  ['(auth)/reset-password-confirm', '/login', null],
  ['(app)/index', '/login', '/login'],
  ['vendor-unavailable', '/login', '/login'],

  // Authenticated internal user: evicted from login/signup only. Notably NOT
  // from reset-password-confirm, whose setSession() call is what makes the
  // user look authenticated in the first place.
  ['(auth)/login', '/(app)', '/'],
  ['(auth)/signup', '/(app)', '/'],
  ['(auth)/onboarding', '/(app)', null],
  ['(auth)/reset-password', '/(app)', null],
  ['(auth)/reset-password-confirm', '/(app)', null],
  ['(app)/index', '/(app)', null],
  ['vendor-unavailable', '/(app)', '/'],

  // Authenticated vendor: same allowlist. A vendor must not reach the app
  // shell, but must still be able to finish a password reset or onboarding.
  ['(auth)/login', '/vendor-unavailable', '/vendor-unavailable'],
  ['(auth)/signup', '/vendor-unavailable', '/vendor-unavailable'],
  ['(auth)/onboarding', '/vendor-unavailable', null],
  ['(auth)/reset-password', '/vendor-unavailable', null],
  ['(auth)/reset-password-confirm', '/vendor-unavailable', null],
  ['(app)/index', '/vendor-unavailable', '/vendor-unavailable'],
  ['vendor-unavailable', '/vendor-unavailable', null],
]

describe('resolveRedirect', () => {
  it.each(CASES)('on %s with target %s -> %s', (screen, target, expected) => {
    expect(resolveRedirect(target, SCREENS[screen]!)).toBe(expected)
  })

  it('never evicts from reset-password-confirm, whatever the target', () => {
    const segments = SCREENS['(auth)/reset-password-confirm']!
    const targets: InitialRoute[] = ['/login', '/(app)', '/vendor-unavailable']
    for (const target of targets) {
      expect(resolveRedirect(target, segments)).toBeNull()
    }
  })

  it('never evicts from onboarding, whatever the target', () => {
    const segments = SCREENS['(auth)/onboarding']!
    const targets: InitialRoute[] = ['/login', '/(app)', '/vendor-unavailable']
    for (const target of targets) {
      expect(resolveRedirect(target, segments)).toBeNull()
    }
  })

  it('leaves an unresolved (empty) segment list to the /login branch only', () => {
    // Cold start before the router has settled: segments is []. An
    // unauthenticated user is pushed to /login; an authenticated one is sent
    // to their home rather than being stranded.
    expect(resolveRedirect('/login', [])).toBe('/login')
    expect(resolveRedirect('/(app)', [])).toBe('/')
    expect(resolveRedirect('/vendor-unavailable', [])).toBe('/vendor-unavailable')
  })

  it('treats an unknown future auth-group screen as safe by default', () => {
    // The allowlist is the point: an M1+ screen added under (auth) does not
    // become a new eviction hole.
    expect(resolveRedirect('/(app)', ['(auth)', 'accept-invite'])).toBeNull()
    expect(resolveRedirect('/vendor-unavailable', ['(auth)', 'accept-invite'])).toBeNull()
  })
})
