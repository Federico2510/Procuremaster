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
