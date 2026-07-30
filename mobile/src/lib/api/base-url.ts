import { Platform } from 'react-native'
import { resolveLocalHost } from '../config/resolve-local-host'

export const API_URL = resolveLocalHost(
  process.env.EXPO_PUBLIC_API_URL!,
  Platform.OS as 'ios' | 'android' | 'web',
  __DEV__
)
