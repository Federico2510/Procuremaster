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
