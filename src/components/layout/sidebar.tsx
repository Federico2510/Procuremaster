'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  LayoutDashboard,
  Kanban,
  ClipboardList,
  CheckSquare,
  FileText,
  Activity,
  Settings,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { UserRole } from '@/types'

type NavItem = {
  href: string
  label: string
  icon: typeof LayoutDashboard
  roles: UserRole[]
}

const NAV_ITEMS: NavItem[] = [
  {
    href: '/dashboard',
    label: 'Dashboard',
    icon: LayoutDashboard,
    roles: ['procurement_manager', 'department_head', 'finance_approver'],
  },
  {
    href: '/pipeline',
    label: 'Pipeline',
    icon: Kanban,
    roles: ['procurement_manager', 'department_head', 'finance_approver'],
  },
  {
    href: '/requirements',
    label: 'Requirements',
    icon: ClipboardList,
    roles: ['procurement_manager', 'department_head'],
  },
  {
    href: '/approvals',
    label: 'Approvals',
    icon: CheckSquare,
    roles: ['procurement_manager', 'finance_approver', 'department_head'],
  },
  {
    href: '/contracts',
    label: 'Contracts',
    icon: FileText,
    roles: ['procurement_manager', 'finance_approver'],
  },
  {
    href: '/activity',
    label: 'Activity',
    icon: Activity,
    roles: ['procurement_manager', 'department_head', 'finance_approver'],
  },
  {
    href: '/settings/organisation',
    label: 'Settings',
    icon: Settings,
    roles: ['procurement_manager', 'department_head'],
  },
]

type SidebarProps = {
  role: UserRole
  fullName: string
  email: string
  avatarUrl?: string | null
}

export function Sidebar({ role, fullName, email, avatarUrl }: SidebarProps) {
  const pathname = usePathname()
  const items = NAV_ITEMS.filter((item) => item.roles.includes(role))
  const initials = fullName
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

  return (
    <aside className="flex h-full w-64 flex-col border-r border-border bg-card">
      <div className="flex h-14 items-center gap-2 bg-gradient-to-br from-blue-700 to-violet-700 px-3">
        <span className="font-heading text-primary-foreground">PM</span>
        <span className="font-heading text-sm text-primary-foreground">ProcureMaster</span>
      </div>

      <nav className="flex-1 space-y-1 p-3">
        {items.map((item) => {
          const isActive = pathname.startsWith(item.href)
          const Icon = item.icon
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex items-center gap-2 rounded px-3 py-2.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                isActive
                  ? 'border-l-2 border-primary bg-accent font-medium text-primary'
                  : 'border-l-2 border-transparent text-muted-foreground hover:bg-accent/60'
              )}
            >
              <Icon className="size-5" />
              {item.label}
            </Link>
          )
        })}
      </nav>

      <div className="border-t border-border p-3">
        <div className="flex items-center gap-2 px-1 py-1.5">
          <div className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary text-xs font-medium text-primary-foreground">
            {avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatarUrl} alt={fullName} className="size-full object-cover" />
            ) : (
              initials
            )}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-foreground">{fullName}</p>
            <p className="truncate text-xs text-muted-foreground">{email}</p>
          </div>
        </div>
      </div>
    </aside>
  )
}
