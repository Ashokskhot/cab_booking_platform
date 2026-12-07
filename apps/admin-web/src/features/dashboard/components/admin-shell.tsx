import { useState } from 'react';
import type { ReactNode } from 'react';
import {
  Building2,
  ClipboardCheck,
  FileCheck2,
  ChevronRight,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldUser,
  Users,
  CarFront,
  X,
} from 'lucide-react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { BrandLockup } from '@/components/brand-lockup';
import { useToast } from '@/components/toast-provider';
import { useAuth } from '@/features/auth/hooks/use-auth';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

export function AdminShell({ children }: { children?: ReactNode }) {
  const { user, logout } = useAuth();
  const toast = useToast();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const initials = user?.email.slice(0, 1).toUpperCase() ?? 'A';
  const location = useLocation();
  const pageTitles: Record<string, string> = {
    '/dashboard': 'Dashboard',
    '/companies': 'Companies',
    '/drivers': 'Drivers',
    '/vehicles': 'Vehicles',
    '/compliance': 'Compliance Documents',
    '/users': 'Users',
    '/audit-logs': 'Audit Logs',
  };
  const basePath = '/' + location.pathname.split('/').filter(Boolean)[0];
  const currentTitle = pageTitles[basePath] ?? 'Platform';
  const hasDetailPage = Boolean(pageTitles[basePath]) && location.pathname !== basePath;

  async function handleLogout() {
    try {
      await logout();
      toast.success('Signed out');
    } catch {
      toast.error('Sign out could not be confirmed', 'Your local session has been cleared.');
    }
  }
  const navSections = [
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

  return (
    <div className="min-h-screen bg-background">
      {mobileNavOpen && (
        <button
          className="fixed inset-0 z-20 bg-slate-950/45 backdrop-blur-[2px] md:hidden"
          aria-label="Close navigation menu"
          onClick={() => setMobileNavOpen(false)}
        />
      )}
      <aside className={cn(
        'invisible fixed inset-y-0 left-0 z-30 flex w-[264px] -translate-x-full flex-col border-r border-white/10 bg-[linear-gradient(165deg,#172554_0%,#142044_100%)] px-[18px] py-6 shadow-[8px_0_28px_rgb(23_37_84_/_5%)] transition-[transform,visibility] duration-200 md:visible md:translate-x-0',
        mobileNavOpen && 'visible translate-x-0',
      )}>
        <div className="flex items-center justify-between">
          <BrandLockup className="px-2 pt-1 pb-7 text-white [&>span:first-child]:size-10 [&>span:first-child]:rounded-[13px]" />
          <Button
            variant="ghost"
            size="icon"
            className="text-white/75 hover:bg-white/10 hover:text-white md:hidden"
            aria-label="Close navigation menu"
            onClick={() => setMobileNavOpen(false)}
          >
            <X />
          </Button>
        </div>
        <nav className="flex-1 space-y-4 overflow-y-auto [scrollbar-color:rgb(255_255_255_/_24%)_transparent] [scrollbar-width:thin]" aria-label="Main navigation">
          {navSections.map((section) => (
            <div className="space-y-1" key={section.label}>
              <span className="mb-1 block px-2.5 py-2 text-[10px] font-bold tracking-[0.14em] text-slate-300/60 uppercase">{section.label}</span>
              {section.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    cn(
                      'group flex min-h-11 items-center gap-3 rounded-[13px] px-3 text-[13px] font-semibold text-slate-100/75 transition-colors hover:bg-white/[0.07] hover:text-white',
                      isActive && 'bg-[#536fdd]/30 font-bold text-white shadow-[inset_3px_0_0_#9aafff]',
                    )
                  }
                  onClick={() => setMobileNavOpen(false)}
                >
                  <item.icon className="text-slate-200/80 transition-transform group-hover:translate-x-px group-hover:text-white" size={17} aria-hidden="true" />
                  {item.label}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="mt-auto border-t border-white/10 px-2 pt-4">
          <div className="mb-3 flex items-center gap-2.5 rounded-[14px] border border-white/10 bg-white/[0.07] p-2.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#5873df] text-xs font-bold text-white" aria-hidden="true">{initials}</span>
            <span className="grid min-w-0 gap-0.5">
              <strong className="text-xs font-semibold text-white">Super Admin</strong>
              <span className="truncate text-[10px] text-slate-300/75">{user?.email}</span>
            </span>
          </div>
        </div>
      </aside>

      <div className="min-h-screen md:ml-[264px]">
        <header className="sticky top-0 z-20 flex min-h-[68px] items-center justify-between gap-4 border-b border-border/80 bg-white/95 px-4 shadow-[0_1px_0_rgb(23_37_84_/_2%)] backdrop-blur-xl sm:px-6 lg:px-12">
          <div className="flex min-w-0 items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              className="shrink-0 md:hidden"
              aria-label="Open navigation menu"
              aria-expanded={mobileNavOpen}
              onClick={() => setMobileNavOpen(true)}
            >
              <Menu />
            </Button>
            <nav className="flex min-w-0 items-center gap-2.5 text-xs font-medium text-slate-500" aria-label="Breadcrumb">
              <span className="hidden sm:inline">Workspace</span>
              <ChevronRight size={14} aria-hidden="true" />
              {hasDetailPage ? (
                <>
                  <Link className="truncate transition-colors hover:text-primary" to={basePath}>{currentTitle}</Link>
                  <ChevronRight size={14} aria-hidden="true" />
                  <span className="font-bold text-brand-navy" aria-current="page">Details</span>
                </>
              ) : (
                <span className="truncate font-bold text-brand-navy" aria-current="page">{currentTitle}</span>
              )}
            </nav>
          </div>
          <div className="flex shrink-0 items-center">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex items-center gap-2.5 rounded-[14px] p-1.5 pr-2.5 text-left transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" type="button" aria-label="Open account menu">
                  <span className="grid size-9 place-items-center rounded-full bg-[#e9edff] text-xs font-bold text-[#304fc4]" aria-hidden="true">{initials}</span>
                  <span className="hidden sm:grid sm:gap-0.5">
                    <strong className="text-xs font-bold text-slate-800">Super Admin</strong>
                    <span className="max-w-48 truncate text-[11px] text-slate-500">{user?.email}</span>
                  </span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-44">
                <DropdownMenuItem onSelect={() => void handleLogout()}>
                  <LogOut />
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1480px] px-4 py-7 sm:px-6 sm:py-8 lg:px-12 lg:py-12">{children ?? <Outlet />}</main>
      </div>
    </div>
  );
}
