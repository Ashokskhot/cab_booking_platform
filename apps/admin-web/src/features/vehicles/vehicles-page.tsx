import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { PageHeading } from '@/components/page-heading';
import { Pagination } from '@/components/pagination';
import { SearchField } from '@/components/search-field';
import { StatusBadge } from '@/components/status-badge';
import { StateMessage } from '@/components/state-message';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { adminService } from '@/features/admin/services/admin.service';
import { useDebouncedValue } from '@/lib/use-debounced-value';

export function VehiclesPage() {
  const [page, setPage] = useState(1);
  const [searchParams, setSearchParams] = useSearchParams();
  const status = ['ALL', 'CURRENT', 'REPLACED', 'DEACTIVATED'].find(
    (value) => value === searchParams.get('status'),
  ) ?? 'ALL';
  const verificationStatus = ['ALL', 'PENDING', 'APPROVED', 'REJECTED'].find(
    (value) => value === searchParams.get('verificationStatus'),
  ) ?? 'ALL';
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search.trim());
  const query = useQuery({
    queryKey: ['vehicles', page, status, verificationStatus, debouncedSearch],
    queryFn: () =>
      adminService.listVehicles({
        page,
        limit: 20,
        status: status === 'ALL' ? undefined : status,
        verificationStatus: verificationStatus === 'ALL' ? undefined : verificationStatus,
        search: debouncedSearch || undefined,
      }),
  });

  function updateFilter(name: string, value: string) {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      if (value === 'ALL') next.delete(name);
      else next.set(name, value);
      return next;
    }, { replace: true });
    setPage(1);
  }

  return (
    <div className="min-h-full">
        <PageHeading title="Vehicles" description="Review current and replacement vehicle records." />
        <section className="overflow-hidden rounded-[18px] border border-[#e5eaf2] bg-white shadow-sm">
          <div className="flex flex-wrap items-center gap-2.5 border-b border-slate-100 bg-white p-3.5 sm:p-[18px]">
            <SearchField
              value={search}
              onChange={(value) => { setSearch(value); setPage(1); }}
              placeholder="Search registration, vehicle, driver, or email"
              ariaLabel="Search vehicles"
            />
            <Select value={status} onValueChange={(value) => updateFilter('status', value)}>
              <SelectTrigger className="w-[calc(50%-0.3125rem)] sm:w-40"><SelectValue placeholder="Vehicle status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All vehicle states</SelectItem>
                <SelectItem value="CURRENT">Current</SelectItem>
                <SelectItem value="REPLACED">Replaced</SelectItem>
                <SelectItem value="DEACTIVATED">Deactivated</SelectItem>
              </SelectContent>
            </Select>
            <Select value={verificationStatus} onValueChange={(value) => updateFilter('verificationStatus', value)}>
              <SelectTrigger className="w-[calc(50%-0.3125rem)] sm:w-40"><SelectValue placeholder="Verification" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All verification states</SelectItem>
                <SelectItem value="PENDING">Pending</SelectItem>
                <SelectItem value="APPROVED">Approved</SelectItem>
                <SelectItem value="REJECTED">Rejected</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {query.isLoading ? (
            <Skeleton className="h-48 w-full rounded-none" />
          ) : query.isError ? (
            <StateMessage kind="error" title="Vehicles could not be loaded" description="Check the API connection and your Super Admin session." onRetry={() => void query.refetch()} />
          ) : !query.data?.items.length ? (
            <StateMessage title="No vehicles found" description="No vehicles match the current filters." />
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Registration</TableHead>
                    <TableHead>Vehicle</TableHead>
                    <TableHead>Driver</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Verification</TableHead>
                    <TableHead>Registered</TableHead>
                    <TableHead aria-label="Actions" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {query.data.items.map((vehicle) => (
                    <TableRow key={vehicle.id}>
                      <TableCell><strong>{vehicle.registrationNumber}</strong></TableCell>
                      <TableCell>{[vehicle.manufacturer, vehicle.model].filter(Boolean).join(' ') || vehicle.vehicleType}</TableCell>
                      <TableCell>
                        <div className="grid gap-1">
                          <strong className="text-[11px] font-bold text-[#263958]">{vehicle.driver.name}</strong>
                          <span className="text-[10px] text-slate-500">{vehicle.driver.user.email}</span>
                        </div>
                      </TableCell>
                      <TableCell><StatusBadge status={vehicle.status} /></TableCell>
                      <TableCell><StatusBadge status={vehicle.verificationStatus} /></TableCell>
                      <TableCell>{new Date(vehicle.createdAt).toLocaleDateString()}</TableCell>
                      <TableCell className="text-right">
                        <Button variant="outline" size="sm" asChild>
                          <Link to={`/vehicles/${vehicle.id}`}>View</Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <Pagination
                page={query.data!.meta.page}
                totalPages={query.data!.meta.totalPages}
                total={query.data!.meta.total}
                onPageChange={setPage}
              />
            </>
          )}
        </section>
    </div>
  );
}
