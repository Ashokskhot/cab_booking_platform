import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { ConfirmationDialog } from '@/components/confirmation-dialog';
import { PageHeading } from '@/components/page-heading';
import { StateMessage } from '@/components/state-message';
import { StatusBadge } from '@/components/status-badge';
import { useToast } from '@/components/toast-provider';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { adminService } from '@/features/admin/services/admin.service';
import { apiErrorMessage } from '@/lib/api-error';

type CompanyAction = 'approve' | 'reject' | 'suspend' | 'reactivate';

export function CompanyDetailPage() {
  const { companyId } = useParams();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [action, setAction] = useState<CompanyAction | null>(null);
  const query = useQuery({
    queryKey: ['company', companyId],
    queryFn: () => adminService.getCompany(companyId!),
    enabled: Boolean(companyId),
  });
  const mutation = useMutation({
    mutationFn: (reason?: string) => {
      if (action === 'approve') return adminService.approveCompany(companyId!, reason);
      if (action === 'reject') return adminService.rejectCompany(companyId!, reason!);
      if (action === 'suspend') return adminService.suspendUser(query.data!.user.id, reason!);
      return adminService.reactivateUser(query.data!.user.id, reason!);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['company', companyId] });
      await queryClient.invalidateQueries({ queryKey: ['companies'] });
      await queryClient.invalidateQueries({ queryKey: ['users'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      await queryClient.invalidateQueries({ queryKey: ['audit'] });
      toast.success('Company updated', 'Company account changes were saved.');
      setAction(null);
    },
    onError: (error) => toast.error(
      'Company could not be updated',
      apiErrorMessage(error, 'Refresh the page and try again.'),
    ),
  });

  const userStatus = query.data?.user.status;
  const approvalStatus = userStatus === 'ACTIVE' || userStatus === 'SUSPENDED'
    ? 'APPROVED'
    : userStatus === 'PENDING_APPROVAL'
      ? 'PENDING'
      : userStatus;

  return (
    <div className="min-h-full">
      <PageHeading
        title="Company details"
        description="Operational company profile, linked account, and approval history."
        actions={<Button variant="outline" asChild><Link to="/companies"><ArrowLeft />Back to companies</Link></Button>}
      />
      {query.isLoading ? (
        <Skeleton className="mb-4 h-64 w-full" />
      ) : query.isError ? (
        <StateMessage
          kind="error"
          title="Company could not be loaded"
          description="The company profile request failed."
          onRetry={() => void query.refetch()}
        />
      ) : query.data ? (
        <>
          <Card className="mb-4 py-0">
            <CardContent className="p-5 sm:p-7">
              <div className="mb-5 flex flex-col justify-between gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-start">
                <div>
                  <p className="mb-1 text-[10px] font-extrabold tracking-[0.12em] text-primary uppercase">Travel company</p>
                  <h2 className="m-0 text-xl font-extrabold tracking-tight text-[#1c2d4d]">{query.data.displayName || query.data.legalName}</h2>
                  <p className="mb-0 mt-1 text-xs text-muted-foreground">{query.data.user.email}</p>
                </div>
                <div className="flex flex-wrap justify-start gap-1.5 sm:justify-end">
                  <StatusBadge status={approvalStatus} />
                  <StatusBadge status={query.data.user.status} />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  ['Legal name', query.data.legalName],
                  ['Registration number', query.data.registrationNumber],
                  ['Phone', query.data.phone],
                  ['Contact person', query.data.contactPerson],
                  ['Contact email', query.data.contactEmail],
                  ['Business description', query.data.businessDescription],
                  ['Address', [query.data.address, query.data.city, query.data.state, query.data.postalCode].filter(Boolean).join(', ')],
                  ['Country', query.data.country],
                  ['Tax registration', query.data.taxRegistrationNumber],
                  ['Account created', new Date(query.data.user.createdAt).toLocaleString()],
                ].map(([label, value]) => (
                  <div className="grid min-w-0 gap-1.5 rounded-[14px] border border-slate-100 bg-slate-50/60 p-3.5" key={label}>
                    <span className="text-[9px] font-bold tracking-wider text-slate-500 uppercase">{label}</span>
                    <strong className="break-words text-xs font-semibold leading-relaxed text-[#283a59]">{value || 'Not provided'}</strong>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
          <Card className="mb-4 py-0">
            <CardContent className="p-5 sm:p-7">
              <div className="mb-4">
                <div><h2 className="m-0 text-sm font-extrabold tracking-tight text-[#1c2d4d]">Approval history</h2><p className="mb-0 mt-1 text-[11px] text-muted-foreground">Recorded company review decisions and remarks.</p></div>
              </div>
              {query.data.approvalHistory.length ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Decision</TableHead><TableHead>Reviewer</TableHead><TableHead>Remarks</TableHead><TableHead>Date</TableHead></TableRow></TableHeader>
                  <TableBody>{query.data.approvalHistory.map((review) => (
                    <TableRow key={review.id}>
                      <TableCell><StatusBadge status={review.decision} /></TableCell>
                      <TableCell>{review.reviewer.email}</TableCell>
                      <TableCell>{review.remarks || 'No remarks'}</TableCell>
                      <TableCell>{new Date(review.createdAt).toLocaleString()}</TableCell>
                    </TableRow>
                  ))}</TableBody>
                </Table>
              ) : (
                <StateMessage title="No approval history" description="This company has not yet been reviewed." />
              )}
            </CardContent>
          </Card>
          {userStatus === 'PENDING_APPROVAL' && (
            <div className="my-4 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setAction('reject')}>Reject</Button>
              <Button onClick={() => setAction('approve')}>Approve company</Button>
            </div>
          )}
          {userStatus === 'ACTIVE' && (
            <div className="my-4 flex justify-end gap-2">
              <Button variant="destructive" onClick={() => setAction('suspend')}>Suspend account</Button>
            </div>
          )}
          {userStatus === 'SUSPENDED' && (
            <div className="my-4 flex justify-end gap-2">
              <Button onClick={() => setAction('reactivate')}>Reactivate account</Button>
            </div>
          )}
        </>
      ) : null}
      <ConfirmationDialog
        open={action !== null}
        title={action === 'approve' ? 'Approve company' : action === 'reject' ? 'Reject company' : action === 'suspend' ? 'Suspend company account' : 'Reactivate company account'}
        description={action === 'approve' ? 'This will activate the company account.' : action === 'reject' ? 'Provide a reason for rejecting this company.' : action === 'suspend' ? 'Provide a reason for suspending this company account.' : 'Provide a reason for reactivating this company account.'}
        confirmLabel={action === 'approve' ? 'Approve' : action === 'reject' ? 'Reject' : action === 'suspend' ? 'Suspend' : 'Reactivate'}
        destructive={action === 'reject' || action === 'suspend'}
        requireReason={action !== 'approve'}
        pending={mutation.isPending}
        onOpenChange={(open) => {
          if (!open && !mutation.isPending) setAction(null);
        }}
        onConfirm={(reason) => mutation.mutate(reason)}
      />
    </div>
  );
}
