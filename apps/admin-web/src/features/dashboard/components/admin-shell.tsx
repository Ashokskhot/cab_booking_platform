import { useState } from 'react';
import type { ReactNode } from 'react';
import {
  Building2,
  CarFront,
  ChevronRight,
  ClipboardCheck,
  FileCheck2,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldUser,
  Users,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { BrandLockup } from '@/components/brand-lockup';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Sheet,
  SheetContent,
  SheetTitle,
} from '@/components/ui/sheet';
import { useToast } from '@/components/toast-provider';
import { useAuth } from '@/features/auth/hooks/use-auth';
import { cn } from '@/lib/utils';

const navSections: {
  label: string;
  items: { label: string; to: string; icon: LucideIcon }[];
}[] = [
  {
    label: 'Overview',
    items: [{ label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard }],
  },
  {
    label: 'Platform Management',
    items: [
      { label: 'Companies', to: '/companies', icon: Building2 },
      { label: 'Drivers', to: '/drivers', icon: Users },
      { label: 'Vehicles', to: '/vehicles', icon: CarFront },
      { label: 'Compliance Documents', to: '/compliance', icon: FileCheck2 },
    ],
  },
  {
    label: 'Administration',
    items: [
      { label: 'Users', to: '/users', icon: ShieldUser },
      { label: 'Audit Logs', to: '/audit-logs', icon: ClipboardCheck },
    ],
  },
];

const pageTitles: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/companies': 'Companies',
  '/drivers': 'Drivers',
  '/vehicles': 'Vehicles',
  '/compliance': 'Compliance Documents',
  '/users': 'Users',
  '/audit-logs': 'Audit Logs',
};

type SidebarContentProps = {
  collapsed?: boolean;
  email?: string;
  initials: string;
  onNavigate?: () => void;
  onLogout: () => void;
};

function SidebarContent({
  collapsed = false,
  email,
  initials,
  onNavigate,
  onLogout,
}: SidebarContentProps) {
  return (
    <>
      <div
        className={cn(
          'flex min-h-14 items-center border-b border-white/10 px-2 pb-4 dark:border-border',
          collapsed ? 'justify-center' : 'justify-between',
        )}
      >
        <BrandLockup
          title="Cab Booking Platform Administration"
          className={cn(
            'min-w-0 text-white dark:text-foreground',
            collapsed
              ? '[&>span:last-child]:hidden [&>span:first-child]:size-10'
              : '[&>span:first-child]:size-10',
          )}
        />
      </div>

      <nav
        aria-label="Main navigation"
        className="min-h-0 flex-1 space-y-5 overflow-y-auto py-5 [scrollbar-color:rgb(255_255_255_/_24%)_transparent] [scrollbar-width:thin]"
      >
        {navSections.map((section) => (
          <div className="space-y-1" key={section.label}>
            {!collapsed && (
              <h2 className="mb-1 px-3 py-1.5 text-[10px] font-bold tracking-[0.12em] text-white/55 uppercase dark:text-muted-foreground">
                {section.label}
              </h2>
            )}
            {section.items.map(({ icon: Icon, label, to }) => (
              <NavLink
                key={to}
                to={to}
                title={collapsed ? label : undefined}
                aria-label={collapsed ? label : undefined}
                onClick={onNavigate}
                className={({ isActive }) =>
                  cn(
                    'group relative flex min-h-11 items-center gap-3 rounded-xl px-3 text-[13px] font-medium text-white/75 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-brand-navy dark:text-foreground/75 dark:hover:bg-white/5 dark:hover:text-foreground dark:focus-visible:ring-offset-background',
                    collapsed && 'justify-center px-0',
                    isActive &&
                      'bg-white/10 font-semibold text-white shadow-[inset_3px_0_0_var(--cb-color-primary)] dark:bg-primary/15 dark:text-foreground',
                  )
                }
              >
                <Icon
                  className="shrink-0"
                  size={18}
                  strokeWidth={1.9}
                  aria-hidden="true"
                />
                {!collapsed && <span className="truncate">{label}</span>}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      <div className="mt-auto border-t border-white/10 pt-4 dark:border-border">
        <div
          className={cn(
            'mb-2 flex min-w-0 items-center gap-3 rounded-xl border border-white/10 bg-white/5 p-2.5 dark:border-border dark:bg-card',
            collapsed && 'justify-center px-1.5',
          )}
          title={collapsed ? email : undefined}
        >
          <span
            className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary text-xs font-bold text-primary-foreground"
            aria-hidden="true"
          >
            {initials}
          </span>
          {!collapsed && (
            <span className="grid min-w-0 gap-0.5">
              <strong className="text-xs font-semibold text-white dark:text-foreground">
                Super Admin
              </strong>
              <span className="truncate text-[10px] text-white/65 dark:text-muted-foreground">
                {email}
              </span>
            </span>
          )}
        </div>
        <Button
          type="button"
          variant="ghost"
          className={cn(
            'w-full justify-start gap-3 text-white/75 hover:bg-white/10 hover:text-white dark:text-foreground/75 dark:hover:bg-white/5 dark:hover:text-foreground',
            collapsed && 'justify-center px-0',
          )}
          title={collapsed ? 'Sign out' : undefined}
          aria-label={collapsed ? 'Sign out' : undefined}
          onClick={onLogout}
        >
          <LogOut size={17} aria-hidden="true" />
          {!collapsed && <span>Sign out</span>}
        </Button>
      </div>
    </>
  );
}

export function AdminShell({ children }: { children?: ReactNode }) {
  const { user, logout } = useAuth();
  const toast = useToast();
  const location = useLocation();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const initials = user?.email.slice(0, 1).toUpperCase() ?? 'A';

  const basePath = `/${location.pathname.split('/').filter(Boolean)[0]}`;
  const currentTitle = pageTitles[basePath] ?? 'Platform';
  const hasDetailPage =
    Boolean(pageTitles[basePath]) && location.pathname !== basePath;

  async function handleLogout() {
    try {
      await logout();
      toast.success('Signed out');
    } catch {
      toast.error(
        'Sign out could not be confirmed',
        'Your local session has been cleared.',
      );
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <aside
        aria-label="Application sidebar"
        className={cn(
          'fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-white/10 bg-brand-navy px-3 py-4 text-white shadow-[var(--cb-shadow-md)] transition-[width] duration-200 motion-reduce:transition-none md:flex dark:border-border dark:bg-background dark:text-foreground',
          sidebarCollapsed ? 'w-[76px]' : 'w-[264px]',
        )}
      >
        <SidebarContent
          collapsed={sidebarCollapsed}
          email={user?.email}
          initials={initials}
          onLogout={() => void handleLogout()}
        />
      </aside>

      <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
        <SheetContent
          side="left"
          id="admin-mobile-navigation"
          className="w-[min(86vw,300px)] border-r border-white/10 bg-brand-navy px-3 pt-14 pb-4 text-white dark:border-border dark:bg-background dark:text-foreground"
        >
          <SheetTitle className="sr-only">Main navigation</SheetTitle>
          <SidebarContent
            email={user?.email}
            initials={initials}
            onNavigate={() => setMobileNavOpen(false)}
            onLogout={() => {
              setMobileNavOpen(false);
              void handleLogout();
            }}
          />
        </SheetContent>
      </Sheet>

      <div
        className={cn(
          'min-h-screen transition-[margin] duration-200 motion-reduce:transition-none',
          sidebarCollapsed ? 'md:ml-[76px]' : 'md:ml-[264px]',
        )}
      >
        <header className="sticky top-0 z-20 flex min-h-16 items-center justify-between gap-2 border-b border-border bg-background/95 px-3 shadow-sm backdrop-blur-xl sm:gap-4 sm:px-5 lg:px-7">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="shrink-0 md:hidden"
              aria-label="Open navigation menu"
              aria-controls="admin-mobile-navigation"
              aria-expanded={mobileNavOpen}
              onClick={() => setMobileNavOpen(true)}
            >
              <Menu aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="hidden shrink-0 md:inline-flex"
              aria-label={
                sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'
              }
              aria-pressed={sidebarCollapsed}
              onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen aria-hidden="true" />
              ) : (
                <PanelLeftClose aria-hidden="true" />
              )}
            </Button>

            <nav
              className="flex min-w-0 items-center gap-1.5 text-xs font-medium text-muted-foreground sm:gap-2.5"
              aria-label="Breadcrumb"
            >
              <span className="hidden sm:inline">Workspace</span>
              <ChevronRight
                className="hidden shrink-0 sm:block"
                size={14}
                aria-hidden="true"
              />
              {hasDetailPage ? (
                <>
                  <Link
                    className="truncate transition-colors hover:text-primary"
                    to={basePath}
                  >
                    {currentTitle}
                  </Link>
                  <ChevronRight
                    className="shrink-0"
                    size={14}
                    aria-hidden="true"
                  />
                  <span
                    className="truncate font-semibold text-foreground"
                    aria-current="page"
                  >
                    Details
                  </span>
                </>
              ) : (
                <span
                  className="truncate font-semibold text-foreground"
                  aria-current="page"
                >
                  {currentTitle}
                </span>
              )}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <ThemeToggle />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  className="flex min-h-10 items-center gap-2 rounded-xl p-1 text-left transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:gap-2.5 sm:pr-2"
                  type="button"
                  aria-label="Open account menu"
                >
                  <span
                    className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-bold text-primary"
                    aria-hidden="true"
                  >
                    {initials}
                  </span>
                  <span className="hidden min-w-0 sm:grid sm:gap-0.5">
                    <strong className="text-xs font-semibold text-foreground">
                      Super Admin
                    </strong>
                    <span className="max-w-40 truncate text-[11px] text-muted-foreground lg:max-w-48">
                      {user?.email}
                    </span>
                  </span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                <DropdownMenuLabel className="font-semibold text-foreground">
                  Super Admin
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuLabel className="break-all font-normal">
                  {user?.email}
                </DropdownMenuLabel>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1480px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          {children ?? <Outlet />}
        </main>
      </div>
    </div>
  );
}
