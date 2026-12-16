import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { ConfirmationDialog } from '@/components/confirmation-dialog';
import { PageHeading } from '@/components/page-heading';
import { Pagination } from '@/components/pagination';
import { SearchField } from '@/components/search-field';
import { StateMessage } from '@/components/state-message';
import { StatusBadge } from '@/components/status-badge';
import { useToast } from '@/components/toast-hooks';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { DriverCreateDialog } from '@/features/drivers/driver-create-dialog';
import { adminService } from '@/features/admin/services/admin.service';
import type { DriverSummary } from '@/features/admin/types/admin.types';
import { apiErrorMessage } from '@/lib/api-error';
import { useDebouncedValue } from '@/lib/use-debounced-value';

type DriverAction = 'verify' | 'reject' | 'suspend' | 'reactivate';

export function DriversPage() {
  const [page, setPage] = useState(1);
  const [accountStatus, setAccountStatus] = useState('ALL');
  const [searchParams, setSearchParams] = useSearchParams();
  const verificationStatus = ['ALL', 'PENDING', 'APPROVED', 'REJECTED'].find(
    (value) => value === searchParams.get('verificationStatus'),
  ) ?? 'ALL';
  const onboardingStatus = [
    'ALL',
    'PENDING_SUBMISSION',
    'PENDING_REVIEW',
    'APPROVED',
    'REJECTED',
  ].find((value) => value === searchParams.get('onboardingStatus')) ?? 'ALL';
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [action, setAction] = useState<DriverAction | null>(null);
  const [selectedDriver, setSelectedDriver] = useState<DriverSummary | null>(null);
  const debouncedSearch = useDebouncedValue(search.trim());
  const queryClient = useQueryClient();
  const toast = useToast();
  const query = useQuery({
    queryKey: ['drivers', page, accountStatus, verificationStatus, onboardingStatus, debouncedSearch],
    queryFn: () =>
      adminService.listDrivers({
        page,
        limit: 20,
        accountStatus: accountStatus === 'ALL' ? undefined : accountStatus,
        verificationStatus: verificationStatus === 'ALL' ? undefined : verificationStatus,
        onboardingStatus: onboardingStatus === 'ALL' ? undefined : onboardingStatus,
        search: debouncedSearch || undefined,
      }),
  });

  function updateVerificationStatus(value: string) {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      if (value === 'ALL') next.delete('verificationStatus');
      else next.set('verificationStatus', value);
      return next;
    }, { replace: true });
    setPage(1);
  }

  function updateOnboardingStatus(value: string) {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      if (value === 'ALL') next.delete('onboardingStatus');
      else next.set('onboardingStatus', value);
      return next;
    }, { replace: true });
    setPage(1);
  }
  const mutation = useMutation({
    mutationFn: ({ driver, selectedAction, reason }: {
      driver: DriverSummary;
      selectedAction: DriverAction;
      reason?: string;
    }) => {
      if (selectedAction === 'verify') return adminService.verifyDriver(driver.id);
      if (selectedAction === 'reject') return adminService.rejectDriver(driver.id, reason!);
      if (selectedAction === 'suspend') return adminService.suspendUser(driver.user.id, reason!);
      return adminService.reactivateUser(driver.user.id, reason!);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['drivers'] });
      await queryClient.invalidateQueries({ queryKey: ['driver', selectedDriver?.id] });
      await queryClient.invalidateQueries({ queryKey: ['users'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      await queryClient.invalidateQueries({ queryKey: ['audit'] });
      toast.success('Driver updated', 'The driver account status was updated.');
      setAction(null);
      setSelectedDriver(null);
    },
    onError: (error) => toast.error(
      'Driver could not be updated',
      apiErrorMessage(error, 'Refresh the page and try again.'),
    ),
  });

  function requestAction(driver: DriverSummary, nextAction: DriverAction) {
    setSelectedDriver(driver);
    setAction(nextAction);
  }

  function confirmAction(reason?: string) {
    if (action && selectedDriver) {
      mutation.mutate({ driver: selectedDriver, selectedAction: action, reason });
    }
  }

  const actionTitles: Record<DriverAction, string> = {
    verify: 'Verify driver',
    reject: 'Reject driver',
    suspend: 'Suspend driver account',
    reactivate: 'Reactivate driver account',
  };

  return (
    <div className="min-h-full">
      <PageHeading
        title="Drivers"
        description="Review driver profiles, verification status, vehicles, and account access."
        actions={<Button onClick={() => setCreateOpen(true)}>Add Driver</Button>}
      />
      <section className="overflow-hidden rounded-md border border-border bg-card shadow-none">
        <div className="flex flex-wrap items-center gap-2.5 border-b border-border bg-card p-3 sm:p-4">
          <SearchField
            value={search}
            onChange={(value) => { setSearch(value); setPage(1); }}
            placeholder="Search name, email, phone, or vehicle"
            ariaLabel="Search drivers"
          />
          <Select value={accountStatus} onValueChange={(value) => { setAccountStatus(value); setPage(1); }}>
            <SelectTrigger className="w-[calc(50%-0.3125rem)] sm:w-40"><SelectValue placeholder="Account status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All account statuses</SelectItem>
              <SelectItem value="PENDING_VERIFICATION">Pending verification</SelectItem>
              <SelectItem value="ACTIVE">Active</SelectItem>
              <SelectItem value="REJECTED">Rejected</SelectItem>
              <SelectItem value="SUSPENDED">Suspended</SelectItem>
            </SelectContent>
          </Select>
          <Select value={verificationStatus} onValueChange={updateVerificationStatus}>
            <SelectTrigger className="w-[calc(50%-0.3125rem)] sm:w-40"><SelectValue placeholder="Verification" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All verification states</SelectItem>
              <SelectItem value="PENDING">Pending</SelectItem>
              <SelectItem value="APPROVED">Approved</SelectItem>
              <SelectItem value="REJECTED">Rejected</SelectItem>
            </SelectContent>
          </Select>
          <Select value={onboardingStatus} onValueChange={updateOnboardingStatus}>
            <SelectTrigger className="w-[calc(50%-0.3125rem)] sm:w-44"><SelectValue placeholder="Onboarding" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All onboarding states</SelectItem>
              <SelectItem value="PENDING_SUBMISSION">Pending submission</SelectItem>
              <SelectItem value="PENDING_REVIEW">Pending review</SelectItem>
              <SelectItem value="APPROVED">Approved</SelectItem>
              <SelectItem value="REJECTED">Rejected</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {query.isLoading ? (
          <Skeleton className="h-48 w-full rounded-none" />
        ) : query.isError ? (
          <StateMessage
            kind="error"
            title="Drivers could not be loaded"
            description="Check the API connection and your Super Admin session."
            onRetry={() => void query.refetch()}
          />
        ) : !query.data?.items.length ? (
          <StateMessage title="No drivers found" description="No drivers match the current search or filters." />
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Driver</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Current vehicle</TableHead>
                  <TableHead>Onboarding</TableHead>
                  <TableHead>Account</TableHead>
                  <TableHead>Registered</TableHead>
                  <TableHead aria-label="Actions" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {query.data.items.map((driver) => (
                  <TableRow key={driver.id}>
                    <TableCell>
                      <div className="grid gap-1">
                        <strong className="text-[11px] font-bold text-foreground">{driver.name}</strong>
                        <span className="text-[10px] text-muted-foreground">{driver.user.email}</span>
                      </div>
                    </TableCell>
                    <TableCell>{driver.phone}</TableCell>
                    <TableCell>
                      {driver.vehicles[0]?.registrationNumber || 'Not registered'}
                    </TableCell>
                    <TableCell><StatusBadge status={driver.onboardingStatus} /></TableCell>
                    <TableCell><StatusBadge status={driver.user.status} /></TableCell>
                    <TableCell>{new Date(driver.createdAt).toLocaleDateString()}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex min-w-65 flex-wrap items-center justify-end gap-1.5">
                        <Button variant="outline" size="sm" asChild>
                          <Link to={`/drivers/${driver.id}`}>View</Link>
                        </Button>
                        {driver.onboardingStatus === 'PENDING_REVIEW' && driver.user.status === 'PENDING_VERIFICATION' && (
                          <>
                            <Button size="sm" onClick={() => requestAction(driver, 'verify')}>Approve</Button>
                            <Button size="sm" variant="destructive" onClick={() => requestAction(driver, 'reject')}>Reject</Button>
                          </>
                        )}
                        {driver.user.status === 'ACTIVE' && (
                          <Button size="sm" variant="outline" onClick={() => requestAction(driver, 'suspend')}>Suspend</Button>
                        )}
                        {driver.user.status === 'SUSPENDED' && (
                          <Button size="sm" variant="outline" onClick={() => requestAction(driver, 'reactivate')}>Reactivate</Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Pagination
              page={query.data.meta.page}
              totalPages={query.data.meta.totalPages}
              total={query.data.meta.total}
              onPageChange={setPage}
            />
          </>
        )}
      </section>
      <DriverCreateDialog open={createOpen} onOpenChange={setCreateOpen} />
      <ConfirmationDialog
        open={action !== null}
        title={action ? actionTitles[action] : 'Update driver'}
        description={action === 'verify'
          ? 'This activates the driver account after verification.'
          : action === 'reject'
            ? 'Provide a reason for rejecting this driver.'
            : action === 'suspend'
              ? 'Provide a reason for suspending this driver account.'
              : 'Provide a reason for reactivating this driver account.'}
        confirmLabel={action ? actionTitles[action] : 'Confirm'}
        destructive={action === 'reject' || action === 'suspend'}
        requireReason={action !== 'verify'}
        pending={mutation.isPending}
        onOpenChange={(open) => {
          if (!open && !mutation.isPending) {
            setAction(null);
            setSelectedDriver(null);
          }
        }}
        onConfirm={confirmAction}
      />
    </div>
  );
}
