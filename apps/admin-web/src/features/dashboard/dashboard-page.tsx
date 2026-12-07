import { useState } from 'react';
import { useQueries } from '@tanstack/react-query';
import { Building2, CarFront, FileCheck2, Plus, RefreshCw, ShieldCheck, Users } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeading } from '@/components/page-heading';
import { StatCard } from '@/components/stat-card';
import { StateMessage } from '@/components/state-message';
import { StatusBadge } from '@/components/status-badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { adminService } from '@/features/admin/services/admin.service';
import { CompanyCreateDialog } from '@/features/companies/company-create-dialog';
import { DriverCreateDialog } from '@/features/drivers/driver-create-dialog';
import type { AuditLog, CompanySummary } from '@/features/admin/types/admin.types';

function registrationName(company: CompanySummary) {
  return company.displayName || company.name;
}

function auditDetailsPath(item: AuditLog) {
  const paths: Record<string, string> = {
    COMPANY: 'companies',
    DRIVER_PROFILE: 'drivers',
    VEHICLE: 'vehicles',
    COMPLIANCE_DOCUMENT: 'compliance',
  };
  const resource = paths[item.targetEntity];
  return resource ? `/${resource}/${item.targetEntityId}` : '/audit-logs';
}

function DashboardMetric({
  to,
  label,
  value,
  icon,
  tone,
  detail,
  unavailable,
  loading,
}: {
  to: string;
  label: string;
  value: number | string;
  icon: LucideIcon;
  tone: 'blue' | 'teal' | 'violet' | 'amber';
  detail: string;
  unavailable?: boolean;
  loading: boolean;
}) {
  if (loading) return <Skeleton className="min-h-[138px] rounded-[18px]" />;

  return (
    <Link
      className="group/stat block min-w-0 rounded-[18px] text-inherit no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      to={to}
      aria-label={`View ${label.toLowerCase()}${unavailable ? ', data unavailable' : `: ${value}`}`}
    >
      <StatCard
        label={label}
        value={value}
        icon={icon}
        tone={tone}
        detail={detail}
        unavailable={unavailable}
      />
    </Link>
  );
}

export function DashboardPage() {
  const [companyCreateOpen, setCompanyCreateOpen] = useState(false);
  const [driverCreateOpen, setDriverCreateOpen] = useState(false);
  const [
    companies,
    pendingCompanies,
    drivers,
    pendingDrivers,
    vehicles,
    pendingVehicles,
    documents,
    pendingDocuments,
    audit,
  ] = useQueries({
    queries: [
      { queryKey: ['dashboard', 'companies'], queryFn: () => adminService.listCompanies({ page: 1, limit: 5 }) },
      { queryKey: ['dashboard', 'companies-pending'], queryFn: () => adminService.listCompanies({ page: 1, limit: 1, approvalStatus: 'PENDING' }) },
      { queryKey: ['dashboard', 'drivers'], queryFn: () => adminService.listDrivers({ page: 1, limit: 5 }) },
      { queryKey: ['dashboard', 'drivers-pending'], queryFn: () => adminService.listDrivers({ page: 1, limit: 1, verificationStatus: 'PENDING' }) },
      { queryKey: ['dashboard', 'vehicles'], queryFn: () => adminService.listVehicles({ page: 1, limit: 1 }) },
      { queryKey: ['dashboard', 'vehicles-pending'], queryFn: () => adminService.listVehicles({ page: 1, limit: 1, status: 'CURRENT', verificationStatus: 'PENDING' }) },
      { queryKey: ['dashboard', 'documents'], queryFn: () => adminService.listDocuments({ page: 1, limit: 1 }) },
      { queryKey: ['dashboard', 'documents-pending'], queryFn: () => adminService.listDocuments({ page: 1, limit: 5, status: 'PENDING' }) },
      { queryKey: ['dashboard', 'audit'], queryFn: () => adminService.getAuditLog(1, 5) },
    ],
  });

  const allQueries = [
    companies, pendingCompanies, drivers, pendingDrivers, vehicles,
    pendingVehicles, documents, pendingDocuments, audit,
  ];
  const failed = allQueries.some((query) => query.isError);
  const refreshing = allQueries.some((query) => query.isFetching);
  const retryDashboard = () => {
    void Promise.all(allQueries.map((query) => query.refetch()));
  };

  return (
    <div className="min-h-full">
      <PageHeading
        title="Dashboard"
        description="A clear view of your company, driver, vehicle, and compliance operations."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" onClick={retryDashboard} disabled={refreshing}>
              <RefreshCw className={refreshing ? 'animate-spin' : ''} aria-hidden="true" />
              {refreshing ? 'Refreshing' : 'Refresh'}
            </Button>
            <Button size="sm" variant="outline" asChild>
              <Link to="/audit-logs">Audit logs</Link>
            </Button>
            <Button size="sm" variant="outline" onClick={() => setDriverCreateOpen(true)}>
              <Users aria-hidden="true" />
              Add driver
            </Button>
            <Button size="sm" onClick={() => setCompanyCreateOpen(true)}>
              <Plus aria-hidden="true" />
              Add company
            </Button>
          </div>
        }
      />
      {failed && (
        <StateMessage
          kind="error"
          title="Some dashboard data could not be loaded"
          description="Retry to reload the latest platform totals and activity."
          onRetry={retryDashboard}
        />
      )}
      <section className="mx-auto mb-7 max-w-7xl" aria-labelledby="network-overview-title">
        <div className="mb-4 flex flex-col items-start justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <span className="text-[9px] font-extrabold tracking-[0.14em] text-slate-500 uppercase">Platform</span>
            <h2 className="m-0 mt-1 text-base font-extrabold tracking-tight text-[#1c2d4d]" id="network-overview-title">Network overview</h2>
          </div>
          <p className="m-0 text-[11px] text-slate-500">Registered companies, drivers, vehicles, and documents</p>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <DashboardMetric
            to="/companies"
            label="Travel companies"
            value={companies.data?.meta.total ?? '—'}
            unavailable={companies.isError}
            loading={companies.isLoading}
            icon={Building2}
            tone="blue"
            detail="Registered companies"
          />
          <DashboardMetric
            to="/drivers"
            label="Registered drivers"
            value={drivers.data?.meta.total ?? '—'}
            unavailable={drivers.isError}
            loading={drivers.isLoading}
            icon={Users}
            tone="teal"
            detail="Driver profiles"
          />
          <DashboardMetric
            to="/vehicles"
            label="Registered vehicles"
            value={vehicles.data?.meta.total ?? '—'}
            unavailable={vehicles.isError}
            loading={vehicles.isLoading}
            icon={CarFront}
            tone="violet"
            detail="Vehicle records"
          />
          <DashboardMetric
            to="/compliance"
            label="Compliance documents"
            value={documents.data?.meta.total ?? '—'}
            unavailable={documents.isError}
            loading={documents.isLoading}
            icon={FileCheck2}
            tone="blue"
            detail="Submitted documents"
          />
        </div>
      </section>

      <section className="mb-7" aria-labelledby="review-queue-title">
        <div className="mb-4 flex flex-col items-start justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <span className="text-[9px] font-extrabold tracking-[0.14em] text-slate-500 uppercase">Action required</span>
            <h2 className="m-0 mt-1 text-base font-extrabold tracking-tight text-[#1c2d4d]" id="review-queue-title">Review queue</h2>
          </div>
          <p className="m-0 text-[11px] text-slate-500">Items waiting for a Super Admin decision</p>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <DashboardMetric
            to="/companies?approvalStatus=PENDING"
            label="Pending approvals"
            value={pendingCompanies.data?.meta.total ?? '—'}
            unavailable={pendingCompanies.isError}
            loading={pendingCompanies.isLoading}
            icon={ShieldCheck}
            tone="amber"
            detail="Company approvals"
          />
          <DashboardMetric
            to="/drivers?verificationStatus=PENDING"
            label="Pending verification"
            value={pendingDrivers.data?.meta.total ?? '—'}
            unavailable={pendingDrivers.isError}
            loading={pendingDrivers.isLoading}
            icon={ShieldCheck}
            tone="amber"
            detail="Driver profiles"
          />
          <DashboardMetric
            to="/vehicles?status=CURRENT&verificationStatus=PENDING"
            label="Pending vehicles"
            value={pendingVehicles.data?.meta.total ?? '—'}
            unavailable={pendingVehicles.isError}
            loading={pendingVehicles.isLoading}
            icon={CarFront}
            tone="amber"
            detail="Vehicle verification"
          />
          <DashboardMetric
            to="/compliance?status=PENDING"
            label="Pending documents"
            value={pendingDocuments.data?.meta.total ?? '—'}
            unavailable={pendingDocuments.isError}
            loading={pendingDocuments.isLoading}
            icon={FileCheck2}
            tone="amber"
            detail="Compliance review"
          />
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="min-h-[300px] rounded-[18px] border border-[#e5eaf2] bg-white p-5 shadow-[0_1px_3px_rgb(23_37_84_/_3%),0_8px_24px_rgb(23_37_84_/_4%)]">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="m-0 text-sm font-extrabold tracking-tight text-[#1c2d4d]">Recent audit activity</h2>
              <p className="mb-0 mt-1 text-[11px] text-slate-500">Latest platform administrative actions</p>
            </div>
            <Button size="sm" variant="ghost" asChild><Link to="/audit-logs">View all</Link></Button>
          </div>
          {audit.isLoading ? (
            <Skeleton className="h-44 w-full" />
          ) : audit.isError ? (
            <StateMessage kind="error" title="Audit activity unavailable" description="The audit log request failed." onRetry={() => void audit.refetch()} />
          ) : audit.data?.items.length ? (
            <div className="grid">
              {audit.data.items.map((item) => (
                <Link className="group grid min-h-[68px] grid-cols-[36px_minmax(0,1fr)_auto] items-center gap-2.5 border-t border-slate-100 text-inherit no-underline transition-colors first:border-0 hover:bg-[#f7f9fd] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring max-sm:grid-cols-[36px_minmax(0,1fr)]" to={auditDetailsPath(item)} key={item.id}>
                  <span className="grid size-9 place-items-center rounded-[13px] bg-[#edf0ff] text-[#4561cc]"><ShieldCheck size={16} /></span>
                  <div className="min-w-0">
                    <strong className="text-[11px] font-bold text-[#283a59] group-hover:text-primary">{item.action.replaceAll('_', ' ')}</strong>
                    <p className="mb-0 mt-1 truncate text-[10px] text-slate-500">{item.actor?.email ?? 'Unknown actor'} · {item.targetEntity.replaceAll('_', ' ')}</p>
                  </div>
                  <time className="whitespace-nowrap text-[10px] text-slate-500 max-sm:hidden">{new Date(item.createdAt).toLocaleString()}</time>
                </Link>
              ))}
            </div>
          ) : (
            <StateMessage title="No recent activity" description="No audit events have been recorded." />
          )}
        </section>

        <section className="min-h-[300px] rounded-[18px] border border-[#e5eaf2] bg-white p-5 shadow-[0_1px_3px_rgb(23_37_84_/_3%),0_8px_24px_rgb(23_37_84_/_4%)]">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="m-0 text-sm font-extrabold tracking-tight text-[#1c2d4d]">Pending compliance</h2>
              <p className="mb-0 mt-1 text-[11px] text-slate-500">Documents awaiting Super Admin review</p>
            </div>
            <Button size="sm" variant="ghost" asChild><Link to="/compliance?status=PENDING">Review pending</Link></Button>
          </div>
          {pendingDocuments.isLoading ? (
            <Skeleton className="h-44 w-full" />
          ) : pendingDocuments.isError ? (
            <StateMessage kind="error" title="Pending documents unavailable" description="The compliance request failed." onRetry={() => void pendingDocuments.refetch()} />
          ) : pendingDocuments.data?.items.length ? (
            <div className="grid">
              {pendingDocuments.data.items.map((document) => (
                <Link className="group grid min-h-[68px] grid-cols-[36px_minmax(0,1fr)_auto] items-center gap-2.5 border-t border-slate-100 text-inherit no-underline transition-colors first:border-0 hover:bg-[#f7f9fd] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring max-sm:grid-cols-[36px_minmax(0,1fr)]" to={`/compliance/${document.id}`} key={document.id}>
                  <span className="grid size-9 place-items-center rounded-[13px] bg-[#edf0ff] text-[#4561cc]"><FileCheck2 size={16} /></span>
                  <div className="min-w-0">
                    <strong className="text-[11px] font-bold text-[#283a59] group-hover:text-primary">{document.documentType.replaceAll('_', ' ')}</strong>
                    <p className="mb-0 mt-1 truncate text-[10px] text-slate-500">{document.driverProfile.name}</p>
                  </div>
                  <time className="whitespace-nowrap text-[10px] text-slate-500 max-sm:hidden">{new Date(document.submittedAt).toLocaleDateString()}</time>
                </Link>
              ))}
            </div>
          ) : (
            <StateMessage title="No pending documents" description="There are no documents awaiting review." />
          )}
        </section>

        <section className="rounded-[18px] border border-[#e5eaf2] bg-white p-5 shadow-[0_1px_3px_rgb(23_37_84_/_3%),0_8px_24px_rgb(23_37_84_/_4%)] lg:col-span-2">
          <div className="mb-4">
            <div>
              <h2 className="m-0 text-sm font-extrabold tracking-tight text-[#1c2d4d]">Recent registrations</h2>
              <p className="mb-0 mt-1 text-[11px] text-slate-500">Latest companies and drivers</p>
            </div>
          </div>
          {companies.isLoading || drivers.isLoading ? (
            <Skeleton className="h-44 w-full" />
          ) : companies.isError || drivers.isError ? (
            <StateMessage kind="error" title="Registrations unavailable" description="Recent company or driver records could not be loaded." onRetry={() => { void companies.refetch(); void drivers.refetch(); }} />
          ) : (
            <div className="grid grid-cols-1 gap-x-6 md:grid-cols-2">
              <h3 className="col-span-full mb-1 mt-4 text-[9px] font-bold tracking-[0.13em] text-slate-500 uppercase first:mt-0">Companies</h3>
              {companies.data?.items.length ? companies.data.items.map((company) => (
                <Link className="flex min-h-[58px] min-w-0 items-center justify-between gap-3 rounded-xl border-t border-slate-100 px-2.5 py-2 text-inherit no-underline transition hover:translate-x-0.5 hover:bg-[#f6f8fd] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" to={`/companies/${company.id}`} key={company.id}>
                  <span className="grid min-w-0 gap-0.5"><strong className="truncate text-[11px] font-bold text-[#283a59]">{registrationName(company)}</strong><small className="truncate text-[10px] text-slate-500">{company.user.email}</small></span>
                  <StatusBadge status={company.approvalStatus} />
                </Link>
              )) : <p className="col-span-full text-xs text-muted-foreground">No company registrations.</p>}
              <h3 className="col-span-full mb-1 mt-4 text-[9px] font-bold tracking-[0.13em] text-slate-500 uppercase">Drivers</h3>
              {drivers.data?.items.length ? drivers.data.items.map((driver) => (
                <Link className="flex min-h-[58px] min-w-0 items-center justify-between gap-3 rounded-xl border-t border-slate-100 px-2.5 py-2 text-inherit no-underline transition hover:translate-x-0.5 hover:bg-[#f6f8fd] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" to={`/drivers/${driver.id}`} key={driver.id}>
                  <span className="grid min-w-0 gap-0.5"><strong className="truncate text-[11px] font-bold text-[#283a59]">{driver.name}</strong><small className="truncate text-[10px] text-slate-500">{driver.user.email}</small></span>
                  <StatusBadge status={driver.verificationStatus} />
                </Link>
              )) : <p className="col-span-full text-xs text-muted-foreground">No driver registrations.</p>}
            </div>
          )}
        </section>
      </div>
      <CompanyCreateDialog open={companyCreateOpen} onOpenChange={setCompanyCreateOpen} />
      <DriverCreateDialog open={driverCreateOpen} onOpenChange={setDriverCreateOpen} />
    </div>
  );
}
