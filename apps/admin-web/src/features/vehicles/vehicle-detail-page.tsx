import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { ConfirmationDialog } from '@/components/confirmation-dialog';
import { PageHeading } from '@/components/page-heading';
import { StateMessage } from '@/components/state-message';
import { StatusBadge } from '@/components/status-badge';
import { useToast } from '@/components/toast-hooks';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { adminService } from '@/features/admin/services/admin.service';
import { apiErrorMessage } from '@/lib/api-error';

export function VehicleDetailPage() {
  const { vehicleId } = useParams();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [action, setAction] = useState<'approve' | 'reject' | null>(null);
  const query = useQuery({
    queryKey: ['vehicle', vehicleId],
    queryFn: () => adminService.getVehicle(vehicleId!),
    enabled: Boolean(vehicleId),
  });
  const mutation = useMutation({
    mutationFn: (reason?: string) =>
      action === 'approve'
        ? adminService.approveVehicle(vehicleId!)
        : adminService.rejectVehicle(vehicleId!, reason!),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['vehicle', vehicleId] });
      await queryClient.invalidateQueries({ queryKey: ['vehicles'] });
      await queryClient.invalidateQueries({ queryKey: ['driver'] });
      await queryClient.invalidateQueries({ queryKey: ['documents'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      await queryClient.invalidateQueries({ queryKey: ['audit'] });
      toast.success('Vehicle review saved', 'The vehicle status was updated.');
      setAction(null);
    },
    onError: (error) => toast.error(
      'Vehicle review failed',
      apiErrorMessage(error, 'Refresh the page and try again.'),
    ),
  });

  return (
    <div className="min-h-full">
      <PageHeading
        title="Vehicle details"
        description="Vehicle identity, review status, compliance documents, and replacement history."
        actions={<Button variant="outline" asChild><Link to="/vehicles"><ArrowLeft />Back to vehicles</Link></Button>}
      />
      {query.isLoading ? (
        <Skeleton className="mb-4 h-64 w-full" />
      ) : query.isError ? (
        <StateMessage
          kind="error"
          title="Vehicle could not be loaded"
          description="The vehicle record request failed."
          onRetry={() => void query.refetch()}
        />
      ) : query.data ? (
        <>
          <Card className="mb-4 py-0">
            <CardContent className="p-5 sm:p-7">
              <div className="mb-5 flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-start">
                <div>
                  <p className="mb-1 text-[10px] font-extrabold tracking-[0.12em] text-primary uppercase">Vehicle</p>
                  <h2 className="m-0 text-xl font-extrabold tracking-tight text-foreground">{query.data.registrationNumber}</h2>
                  <p className="mb-0 mt-1 text-xs text-muted-foreground"><Link className="font-semibold text-primary hover:underline" to={`/drivers/${query.data.driver.id}`}>{query.data.driver.name}</Link> · {query.data.driver.user.email}</p>
                </div>
                <div className="flex flex-wrap justify-start gap-1.5 sm:justify-end">
                  <StatusBadge status={query.data.status} />
                  <StatusBadge status={query.data.verificationStatus} />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  { label: 'Type', content: query.data.vehicleType },
                  { label: 'Manufacturer', content: query.data.manufacturer || 'Not provided' },
                  { label: 'Model', content: query.data.model || 'Not provided' },
                  { label: 'Manufacturing year', content: query.data.manufacturingYear?.toString() || 'Not provided' },
                  { label: 'Seating capacity', content: query.data.seatingCapacity?.toString() || 'Not provided' },
                  { label: 'Fuel type', content: query.data.fuelType || 'Not provided' },
                  { label: 'Color', content: query.data.color || 'Not provided' },
                  { label: 'Registered', content: new Date(query.data.createdAt).toLocaleString() },
                  { label: 'Rejection reason', content: query.data.rejectionReason || 'None' },
                  {
                    label: 'Replaces vehicle',
                    content: query.data.replacesVehicleId ? (
                      <Link className="font-semibold text-primary hover:underline" to={`/vehicles/${query.data.replacesVehicleId}`}>
                        View previous vehicle
                      </Link>
                    ) : 'Not a replacement',
                  },
                  {
                    label: 'Replacement vehicle',
                    content: query.data.replacedBy ? (
                      <Link className="font-semibold text-primary hover:underline" to={`/vehicles/${query.data.replacedBy.id}`}>
                        {query.data.replacedBy.registrationNumber} ({query.data.replacedBy.verificationStatus})
                      </Link>
                    ) : 'Current version',
                  },
                ].map(({ label, content }) => (
                  <div className="grid min-w-0 gap-1.5 rounded-md border border-border bg-muted/50 p-3.5" key={label}>
                    <span className="text-[9px] font-bold tracking-wider text-muted-foreground uppercase">{label}</span>
                    <strong className="wrap-break-word text-xs font-semibold leading-relaxed text-foreground">{content}</strong>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
          <Card className="mb-4 py-0">
            <CardContent className="p-5 sm:p-7">
              <div className="mb-4">
                <div><h2 className="m-0 text-sm font-extrabold tracking-tight text-foreground">Vehicle documents</h2><p className="mb-0 mt-1 text-[11px] text-muted-foreground">Document content remains private and is accessed through secure review.</p></div>
              </div>
              {query.data.documents?.length ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Document type</TableHead><TableHead>Status</TableHead><TableHead>Submitted</TableHead><TableHead>Expires</TableHead><TableHead>Rejection reason</TableHead><TableHead /></TableRow></TableHeader>
                  <TableBody>{query.data.documents.map((document) => (
                    <TableRow key={document.id}>
                      <TableCell>
                        <div className="grid gap-0.5">
                          <span>{document.documentType.replaceAll('_', ' ')}</span>
                          {document.replacesDocumentId && (
                            <span className="text-[10px] text-muted-foreground">Replacement submission</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell><StatusBadge status={document.status} /></TableCell>
                      <TableCell>{new Date(document.submittedAt).toLocaleDateString()}</TableCell>
                      <TableCell>{document.expiresAt ? new Date(document.expiresAt).toLocaleDateString() : 'No expiry'}</TableCell>
                      <TableCell>{document.rejectionReason || '—'}</TableCell>
                      <TableCell className="text-right"><Button variant="outline" size="sm" asChild><Link to={`/compliance/${document.id}`}>Review</Link></Button></TableCell>
                    </TableRow>
                  ))}</TableBody>
                </Table>
              ) : (
                <StateMessage title="No vehicle documents" description="No compliance documents are linked to this vehicle." />
              )}
            </CardContent>
          </Card>
          <Card className="mb-4 py-0">
            <CardContent className="p-5 sm:p-7">
              <div className="mb-4">
                <div><h2 className="m-0 text-sm font-extrabold tracking-tight text-foreground">Review history</h2><p className="mb-0 mt-1 text-[11px] text-muted-foreground">Vehicle approval and rejection decisions.</p></div>
              </div>
              {query.data.reviewHistory?.length ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Decision</TableHead><TableHead>Reviewer</TableHead><TableHead>Reason</TableHead><TableHead>Date</TableHead></TableRow></TableHeader>
                  <TableBody>{query.data.reviewHistory.map((review, index) => (
                    <TableRow key={`${review.reviewedAt}-${index}`}>
                      <TableCell><StatusBadge status={review.decision} /></TableCell>
                      <TableCell>{review.reviewer.email}</TableCell>
                      <TableCell>{review.reason || 'Not provided'}</TableCell>
                      <TableCell>{new Date(review.reviewedAt).toLocaleString()}</TableCell>
                    </TableRow>
                  ))}</TableBody>
                </Table>
              ) : (
                <StateMessage title="No review history" description="This vehicle has not been reviewed." />
              )}
            </CardContent>
          </Card>
          {query.data.eligibility && !query.data.eligibility.canApproveVehicle && (
            <StateMessage
              title="Vehicle approval prerequisites remaining"
              description={query.data.eligibility.vehicleApprovalBlockers.join(' • ')}
            />
          )}
          {query.data.status === 'CURRENT' && query.data.verificationStatus === 'PENDING' && (
            <div className="my-4 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setAction('reject')}>Reject</Button>
              <Button
                disabled={query.data.eligibility ? !query.data.eligibility.canApproveVehicle : false}
                onClick={() => setAction('approve')}
              >
                Approve vehicle
              </Button>
            </div>
          )}
        </>
      ) : null}
      <ConfirmationDialog
        open={action !== null}
        title={action === 'approve' ? 'Approve vehicle' : 'Reject vehicle'}
        description={action === 'approve' ? 'This will approve the pending current vehicle.' : 'Provide a reason for rejecting this vehicle.'}
        confirmLabel={action === 'approve' ? 'Approve' : 'Reject'}
        destructive={action === 'reject'}
        requireReason={action === 'reject'}
        pending={mutation.isPending}
        onOpenChange={(open) => {
          if (!open && !mutation.isPending) setAction(null);
        }}
        onConfirm={(reason) => mutation.mutate(reason)}
      />
    </div>
  );
}
