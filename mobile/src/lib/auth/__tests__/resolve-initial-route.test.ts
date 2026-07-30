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
