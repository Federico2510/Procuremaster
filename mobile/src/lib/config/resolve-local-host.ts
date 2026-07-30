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
