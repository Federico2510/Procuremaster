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
