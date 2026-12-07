import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ConfirmationDialog } from '@/components/confirmation-dialog';
import { PageHeading } from '@/components/page-heading';
import { Pagination } from '@/components/pagination';
import { SearchField } from '@/components/search-field';
import { StateMessage } from '@/components/state-message';
import { StatusBadge } from '@/components/status-badge';
import { useToast } from '@/components/toast-provider';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { PlatformUser } from '@/features/admin/types/admin.types';
import { adminService } from '@/features/admin/services/admin.service';
import { apiErrorMessage } from '@/lib/api-error';
import { useDebouncedValue } from '@/lib/use-debounced-value';

type UserAction = 'suspend' | 'reactivate';

function profileName(user: PlatformUser) {
  return user.company?.displayName || user.company?.name || user.driverProfile?.name || 'Platform administrator';
}

export function UsersPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('ALL');
  const [status, setStatus] = useState('ALL');
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [selectedUser, setSelectedUser] = useState<PlatformUser | null>(null);
  const [action, setAction] = useState<UserAction | null>(null);
  const debouncedSearch = useDebouncedValue(search.trim());
  const queryClient = useQueryClient();
  const toast = useToast();
  const query = useQuery({
    queryKey: ['users', page, debouncedSearch, role, status],
    queryFn: () => adminService.listUsers({
      page,
      limit: 20,
      search: debouncedSearch || undefined,
      role: role === 'ALL' ? undefined : role,
      status: status === 'ALL' ? undefined : status,
    }),
  });
  const userQuery = useQuery({
    queryKey: ['user', selectedUserId],
    queryFn: () => adminService.getUser(selectedUserId!),
    enabled: Boolean(selectedUserId),
  });
  const mutation = useMutation({
    mutationFn: (reason: string) => action === 'suspend'
      ? adminService.suspendUser(selectedUser!.id, reason)
      : adminService.reactivateUser(selectedUser!.id, reason),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['users'] });
      await queryClient.invalidateQueries({ queryKey: ['user', selectedUser?.id] });
      await queryClient.invalidateQueries({ queryKey: ['companies'] });
      await queryClient.invalidateQueries({ queryKey: ['drivers'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      await queryClient.invalidateQueries({ queryKey: ['audit'] });
      toast.success(action === 'suspend' ? 'Account suspended' : 'Account reactivated');
      setAction(null);
      setSelectedUser(null);
    },
    onError: (error) => toast.error(
      'Account status could not be changed',
      apiErrorMessage(error, 'Refresh the page and try again.'),
    ),
  });

  const linkedProfile = userQuery.data?.company
    ? { label: userQuery.data.company.displayName || userQuery.data.company.name, to: `/companies/${userQuery.data.company.id}` }
    : userQuery.data?.driverProfile
      ? { label: userQuery.data.driverProfile.name, to: `/drivers/${userQuery.data.driverProfile.id}` }
      : null;

  return (
    <div className="min-h-full">
      <PageHeading
        title="Users"
        description="Manage platform login accounts and navigate to their linked profiles."
      />
      <section className="overflow-hidden rounded-[18px] border border-[#e5eaf2] bg-white shadow-sm">
        <div className="flex flex-wrap items-center gap-2.5 border-b border-slate-100 bg-white p-3.5 sm:p-[18px]">
          <SearchField
            value={search}
            onChange={(value) => { setSearch(value); setPage(1); }}
            placeholder="Search account email or profile name"
            ariaLabel="Search users"
          />
          <Select value={role} onValueChange={(value) => { setRole(value); setPage(1); }}>
            <SelectTrigger className="w-[calc(50%-0.3125rem)] sm:w-40"><SelectValue placeholder="Role" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All roles</SelectItem>
              <SelectItem value="SUPER_ADMIN">Super Admin</SelectItem>
              <SelectItem value="TRAVEL_COMPANY">Travel Company</SelectItem>
              <SelectItem value="DRIVER">Driver</SelectItem>
            </SelectContent>
          </Select>
          <Select value={status} onValueChange={(value) => { setStatus(value); setPage(1); }}>
            <SelectTrigger className="w-[calc(50%-0.3125rem)] sm:w-40"><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All statuses</SelectItem>
              <SelectItem value="ACTIVE">Active</SelectItem>
              <SelectItem value="PENDING_APPROVAL">Pending approval</SelectItem>
              <SelectItem value="PENDING_VERIFICATION">Pending verification</SelectItem>
              <SelectItem value="REJECTED">Rejected</SelectItem>
              <SelectItem value="SUSPENDED">Suspended</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {query.isLoading ? (
          <Skeleton className="h-48 w-full rounded-none" />
        ) : query.isError ? (
          <StateMessage
            kind="error"
            title="Users could not be loaded"
            description="Check the API connection and your Super Admin session."
            onRetry={() => void query.refetch()}
          />
        ) : !query.data?.items.length ? (
          <StateMessage title="No users found" description="No platform accounts match the current search or filters." />
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Account status</TableHead>
                  <TableHead>Registered</TableHead>
                  <TableHead aria-label="Actions" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {query.data.items.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell><strong>{profileName(user)}</strong></TableCell>
                    <TableCell>{user.email}</TableCell>
                    <TableCell>{user.role.replaceAll('_', ' ')}</TableCell>
                    <TableCell><StatusBadge status={user.status} /></TableCell>
                    <TableCell>{new Date(user.createdAt).toLocaleDateString()}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex min-w-[260px] flex-wrap items-center justify-end gap-1.5">
                        <Button variant="outline" size="sm" onClick={() => setSelectedUserId(user.id)}>Details</Button>
                        {user.role !== 'SUPER_ADMIN' && user.status === 'ACTIVE' && (
                          <Button size="sm" variant="destructive" onClick={() => { setSelectedUser(user); setAction('suspend'); }}>Suspend</Button>
                        )}
                        {user.status === 'SUSPENDED' && (
                          <Button size="sm" onClick={() => { setSelectedUser(user); setAction('reactivate'); }}>Reactivate</Button>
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
      <Dialog open={selectedUserId !== null} onOpenChange={(open) => !open && setSelectedUserId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Platform account</DialogTitle>
            <DialogDescription>Authentication account identity and linked operational profile.</DialogDescription>
          </DialogHeader>
          {userQuery.isLoading ? (
            <Skeleton className="h-44 w-full" />
          ) : userQuery.isError ? (
            <StateMessage kind="error" title="Account details unavailable" description="The account could not be loaded." onRetry={() => void userQuery.refetch()} />
          ) : userQuery.data ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="grid min-w-0 gap-1.5 rounded-[14px] border border-slate-100 bg-slate-50/60 p-3.5"><span className="text-[9px] font-bold tracking-wider text-slate-500 uppercase">Name</span><strong className="break-words text-xs font-semibold text-[#283a59]">{profileName(userQuery.data)}</strong></div>
              <div className="grid min-w-0 gap-1.5 rounded-[14px] border border-slate-100 bg-slate-50/60 p-3.5"><span className="text-[9px] font-bold tracking-wider text-slate-500 uppercase">Email</span><strong className="break-words text-xs font-semibold text-[#283a59]">{userQuery.data.email}</strong></div>
              <div className="grid min-w-0 gap-1.5 rounded-[14px] border border-slate-100 bg-slate-50/60 p-3.5"><span className="text-[9px] font-bold tracking-wider text-slate-500 uppercase">Role</span><strong className="break-words text-xs font-semibold text-[#283a59]">{userQuery.data.role.replaceAll('_', ' ')}</strong></div>
              <div className="grid min-w-0 gap-1.5 rounded-[14px] border border-slate-100 bg-slate-50/60 p-3.5"><span className="text-[9px] font-bold tracking-wider text-slate-500 uppercase">Status</span><strong className="break-words text-xs font-semibold text-[#283a59]"><StatusBadge status={userQuery.data.status} /></strong></div>
              <div className="grid min-w-0 gap-1.5 rounded-[14px] border border-slate-100 bg-slate-50/60 p-3.5"><span className="text-[9px] font-bold tracking-wider text-slate-500 uppercase">Registered</span><strong className="break-words text-xs font-semibold text-[#283a59]">{new Date(userQuery.data.createdAt).toLocaleString()}</strong></div>
              {linkedProfile && (
                <div className="grid min-w-0 gap-1.5 rounded-[14px] border border-slate-100 bg-slate-50/60 p-3.5">
                  <span className="text-[9px] font-bold tracking-wider text-slate-500 uppercase">Linked profile</span>
                  <strong className="break-words text-xs font-semibold text-[#283a59]"><Link to={linkedProfile.to} onClick={() => setSelectedUserId(null)}>{linkedProfile.label}</Link></strong>
                </div>
              )}
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
      <ConfirmationDialog
        open={action !== null}
        title={action === 'suspend' ? 'Suspend account' : 'Reactivate account'}
        description={action === 'suspend'
          ? 'Provide a reason. The user will no longer be able to access the platform.'
          : 'Provide a reason for reactivating this account.'}
        confirmLabel={action === 'suspend' ? 'Suspend account' : 'Reactivate account'}
        destructive={action === 'suspend'}
        requireReason
        pending={mutation.isPending}
        onOpenChange={(open) => {
          if (!open && !mutation.isPending) {
            setAction(null);
            setSelectedUser(null);
          }
        }}
        onConfirm={(reason) => mutation.mutate(reason!)}
      />
    </div>
  );
}
