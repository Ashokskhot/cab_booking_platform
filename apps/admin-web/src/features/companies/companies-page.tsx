import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { ConfirmationDialog } from '@/components/confirmation-dialog';
import { PageHeading } from '@/components/page-heading';
import { Pagination } from '@/components/pagination';
import { SearchField } from '@/components/search-field';
import { StateMessage } from '@/components/state-message';
import { StatusBadge } from '@/components/status-badge';
import { useToast } from '@/components/toast-provider';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { CompanyCreateDialog } from '@/features/companies/company-create-dialog';
import { adminService } from '@/features/admin/services/admin.service';
import type { CompanySummary } from '@/features/admin/types/admin.types';
import { apiErrorMessage } from '@/lib/api-error';
import { useDebouncedValue } from '@/lib/use-debounced-value';

type CompanyAction = 'approve' | 'reject' | 'suspend' | 'reactivate';

export function CompaniesPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [accountStatus, setAccountStatus] = useState('ALL');
  const [searchParams, setSearchParams] = useSearchParams();
  const approvalStatus = ['ALL', 'PENDING', 'APPROVED', 'REJECTED'].find(
    (value) => value === searchParams.get('approvalStatus'),
  ) ?? 'ALL';
  const [createOpen, setCreateOpen] = useState(false);
  const [action, setAction] = useState<CompanyAction | null>(null);
  const [selectedCompany, setSelectedCompany] = useState<CompanySummary | null>(null);
  const debouncedSearch = useDebouncedValue(search.trim());
  const queryClient = useQueryClient();
  const toast = useToast();
  const query = useQuery({
    queryKey: ['companies', page, debouncedSearch, accountStatus, approvalStatus],
    queryFn: () => adminService.listCompanies({
      page,
      limit: 20,
      search: debouncedSearch || undefined,
      accountStatus: accountStatus === 'ALL' ? undefined : accountStatus,
      approvalStatus: approvalStatus === 'ALL' ? undefined : approvalStatus,
    }),
  });

  function updateApprovalStatus(value: string) {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      if (value === 'ALL') next.delete('approvalStatus');
      else next.set('approvalStatus', value);
      return next;
    }, { replace: true });
    setPage(1);
  }
  const mutation = useMutation({
    mutationFn: ({ company, selectedAction, reason }: {
      company: CompanySummary;
      selectedAction: CompanyAction;
      reason?: string;
    }) => {
      if (selectedAction === 'approve') return adminService.approveCompany(company.id, reason);
      if (selectedAction === 'reject') return adminService.rejectCompany(company.id, reason!);
      if (selectedAction === 'suspend') return adminService.suspendUser(company.user.id, reason!);
      return adminService.reactivateUser(company.user.id, reason!);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['companies'] });
      await queryClient.invalidateQueries({ queryKey: ['users'] });
      await queryClient.invalidateQueries({ queryKey: ['company', selectedCompany?.id] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      await queryClient.invalidateQueries({ queryKey: ['audit'] });
      toast.success('Company updated', 'The company account status was updated.');
      setAction(null);
      setSelectedCompany(null);
    },
    onError: (error) => toast.error(
      'Company could not be updated',
      apiErrorMessage(error, 'Refresh the page and try again.'),
    ),
  });

  function requestAction(company: CompanySummary, nextAction: CompanyAction) {
    setSelectedCompany(company);
    setAction(nextAction);
  }

  function confirmAction(reason?: string) {
    if (action && selectedCompany) {
      mutation.mutate({ company: selectedCompany, selectedAction: action, reason });
    }
  }

  const actionTitles: Record<CompanyAction, string> = {
    approve: 'Approve company',
    reject: 'Reject company',
    suspend: 'Suspend company account',
    reactivate: 'Reactivate company account',
  };

  return (
    <div className="min-h-full">
      <PageHeading
        title="Companies"
        description="Review registered travel companies, approval history, and account status."
        actions={<Button onClick={() => setCreateOpen(true)}>Add Company</Button>}
      />
      <section className="overflow-hidden rounded-[18px] border border-[#e5eaf2] bg-white shadow-sm">
        <div className="flex flex-wrap items-center gap-2.5 border-b border-slate-100 bg-white p-3.5 sm:p-[18px]">
          <SearchField
            value={search}
            onChange={(value) => { setSearch(value); setPage(1); }}
            placeholder="Search company, contact, email, or registration"
            ariaLabel="Search companies"
          />
          <Select value={approvalStatus} onValueChange={updateApprovalStatus}>
            <SelectTrigger className="w-[calc(50%-0.3125rem)] sm:w-40"><SelectValue placeholder="Approval status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All approvals</SelectItem>
              <SelectItem value="PENDING">Pending approval</SelectItem>
              <SelectItem value="APPROVED">Approved</SelectItem>
              <SelectItem value="REJECTED">Rejected</SelectItem>
            </SelectContent>
          </Select>
          <Select value={accountStatus} onValueChange={(value) => { setAccountStatus(value); setPage(1); }}>
            <SelectTrigger className="w-[calc(50%-0.3125rem)] sm:w-40"><SelectValue placeholder="Account status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All account statuses</SelectItem>
              <SelectItem value="ACTIVE">Active</SelectItem>
              <SelectItem value="SUSPENDED">Suspended</SelectItem>
              <SelectItem value="PENDING_APPROVAL">Pending approval</SelectItem>
              <SelectItem value="REJECTED">Rejected</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {query.isLoading ? (
          <Skeleton className="h-48 w-full rounded-none" />
        ) : query.isError ? (
          <StateMessage
            kind="error"
            title="Companies could not be loaded"
            description="Check the API connection and your Super Admin session."
            onRetry={() => void query.refetch()}
          />
        ) : !query.data?.items.length ? (
          <StateMessage title="No companies found" description="No travel companies match the current search or filters." />
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Company</TableHead>
                  <TableHead>Contact person</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Approval</TableHead>
                  <TableHead>Account</TableHead>
                  <TableHead>Registered</TableHead>
                  <TableHead aria-label="Actions" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {query.data.items.map((company) => (
                  <TableRow key={company.id}>
                    <TableCell>
                      <div className="grid gap-1">
                        <strong className="text-[11px] font-bold text-[#263958]">{company.displayName || company.name}</strong>
                        <span className="text-[10px] text-slate-500">{company.registrationNumber || 'Registration not provided'}</span>
                      </div>
                    </TableCell>
                    <TableCell>{company.contactPerson || 'Not provided'}</TableCell>
                    <TableCell>{company.user.email}</TableCell>
                    <TableCell>{company.phone}</TableCell>
                    <TableCell><StatusBadge status={company.approvalStatus} /></TableCell>
                    <TableCell><StatusBadge status={company.user.status} /></TableCell>
                    <TableCell>{new Date(company.createdAt).toLocaleDateString()}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex min-w-[260px] flex-wrap items-center justify-end gap-1.5">
                        <Button variant="outline" size="sm" asChild>
                          <Link to={`/companies/${company.id}`}>View</Link>
                        </Button>
                        {company.user.status === 'PENDING_APPROVAL' && (
                          <>
                            <Button size="sm" onClick={() => requestAction(company, 'approve')}>Approve</Button>
                            <Button size="sm" variant="destructive" onClick={() => requestAction(company, 'reject')}>Reject</Button>
                          </>
                        )}
                        {company.user.status === 'ACTIVE' && (
                          <Button size="sm" variant="outline" onClick={() => requestAction(company, 'suspend')}>Suspend</Button>
                        )}
                        {company.user.status === 'SUSPENDED' && (
                          <Button size="sm" variant="outline" onClick={() => requestAction(company, 'reactivate')}>Reactivate</Button>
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
      <CompanyCreateDialog open={createOpen} onOpenChange={setCreateOpen} />
      <ConfirmationDialog
        open={action !== null}
        title={action ? actionTitles[action] : 'Update company'}
        description={action === 'approve'
          ? 'This activates the company account and records the approval.'
          : action === 'reject'
            ? 'Provide a reason for rejecting this company.'
            : action === 'suspend'
              ? 'Provide a reason for suspending this company account.'
              : 'Provide a reason for reactivating this company account.'}
        confirmLabel={action ? actionTitles[action] : 'Confirm'}
        destructive={action === 'reject' || action === 'suspend'}
        requireReason={action !== 'approve'}
        pending={mutation.isPending}
        onOpenChange={(open) => {
          if (!open && !mutation.isPending) {
            setAction(null);
            setSelectedCompany(null);
          }
        }}
        onConfirm={confirmAction}
      />
    </div>
  );
}
