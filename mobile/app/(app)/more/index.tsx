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
