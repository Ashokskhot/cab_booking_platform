import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Download } from 'lucide-react';
import { PageHeading } from '@/components/page-heading';
import { StatusBadge } from '@/components/status-badge';
import { StateMessage } from '@/components/state-message';
import { ConfirmationDialog } from '@/components/confirmation-dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useToast } from '@/components/toast-hooks';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { adminService } from '@/features/admin/services/admin.service';
import { getDocumentDriver } from '@/features/compliance/document-owner';
import { apiErrorMessage } from '@/lib/api-error';

export function ComplianceDetailPage() {
  const { documentId } = useParams();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [action, setAction] = useState<'approve' | 'reject' | null>(null);
  const [downloadError, setDownloadError] = useState('');
  const [downloading, setDownloading] = useState(false);
  const query = useQuery({
    queryKey: ['document', documentId],
    queryFn: () => adminService.getDocument(documentId!),
    enabled: Boolean(documentId),
  });
  const mutation = useMutation({
    mutationFn: (reason?: string) =>
      action === 'approve'
        ? adminService.approveDocument(documentId!)
        : adminService.rejectDocument(documentId!, reason!),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['document', documentId] });
      await queryClient.invalidateQueries({ queryKey: ['documents'] });
      await queryClient.invalidateQueries({ queryKey: ['driver'] });
      await queryClient.invalidateQueries({ queryKey: ['vehicle'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      await queryClient.invalidateQueries({ queryKey: ['audit'] });
      toast.success(action === 'approve' ? 'Document approved' : 'Document rejected', 'The review and audit history were saved.');
      setAction(null);
    },
    onError: (error) => toast.error(
      'Document review failed',
      apiErrorMessage(error, 'Refresh the page and try again.'),
    ),
  });

  async function downloadDocument() {
    setDownloadError('');
    setDownloading(true);
    try {
      const response = await adminService.downloadDocument(documentId!);
      const blob = response.data as Blob;
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `compliance-document-${documentId}`;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success('Document download started');
    } catch {
      setDownloadError('The private document could not be downloaded.');
      toast.error('Document download failed', 'Your access may have expired. Please retry.');
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="min-h-full">
        <PageHeading
          title="Compliance document"
          description="Secure document metadata and Super Admin review."
          actions={<Button variant="outline" asChild><Link to="/compliance"><ArrowLeft />Back to documents</Link></Button>}
        />
        {query.isLoading ? (
          <Skeleton className="mb-4 h-64 w-full" />
        ) : query.isError ? (
          <StateMessage kind="error" title="Document could not be loaded" description="The compliance document request failed." onRetry={() => void query.refetch()} />
        ) : query.data ? (() => {
          const ownerDriver = getDocumentDriver(query.data);
          return (
          <>
            <Card className="mb-4 py-0">
              <CardContent className="p-5 sm:p-7">
                <div className="mb-5 flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-start">
                  <div>
                    <p className="mb-1 text-[10px] font-extrabold tracking-[0.12em] text-primary uppercase">
                      {query.data.vehicle ? 'Vehicle compliance document' : 'Driver compliance document'}
                    </p>
                    <h2 className="m-0 text-xl font-extrabold tracking-tight text-foreground">{query.data.documentType.replaceAll('_', ' ')}</h2>
                    <p className="mb-0 mt-1 text-xs text-muted-foreground">
                      {ownerDriver ? (
                        <>
                          <Link className="font-semibold text-primary hover:underline" to={`/drivers/${ownerDriver.id}`}>
                            {ownerDriver.name}
                          </Link>
                          {` · ${ownerDriver.user.email}`}
                        </>
                      ) : (
                        'Unknown driver'
                      )}
                      {query.data.vehicle ? (
                        <>
                          {' · Vehicle: '}
                          <Link className="font-semibold text-primary hover:underline" to={`/vehicles/${query.data.vehicle.id}`}>
                            {query.data.vehicle.registrationNumber}
                          </Link>
                        </>
                      ) : null}
                    </p>
                  </div>
                  <StatusBadge status={query.data.status} />
                </div>
                {downloadError && <StateMessage kind="error" title="Download unavailable" description={downloadError} />}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {[
                    ['Submitted', new Date(query.data.submittedAt).toLocaleString()],
                    ['Expiry', query.data.expiresAt ? new Date(query.data.expiresAt).toLocaleDateString() : 'No expiry'],
                    ['MIME type', query.data.mimeType],
                    ['File size', `${Math.round(query.data.sizeBytes / 1024)} KB`],
                    ['Replacement of', query.data.replacesDocumentId],
                    ['Vehicle', query.data.vehicle?.registrationNumber],
                    ['Reviewed', query.data.reviewedAt ? new Date(query.data.reviewedAt).toLocaleString() : null],
                    ['Rejection reason', query.data.rejectionReason],
                  ].map(([label, value]) => (
                    <div className="grid min-w-0 gap-1.5 rounded-md border border-border bg-muted/50 p-3.5" key={label}>
                      <span className="text-[9px] font-bold tracking-wider text-muted-foreground uppercase">{label}</span>
                      <strong className="wrap-break-word text-xs font-semibold leading-relaxed text-foreground">{value || 'Not provided'}</strong>
                    </div>
                  ))}
                </div>
                <div className="mt-5 flex justify-start">
                  <Button variant="outline" disabled={downloading} onClick={() => void downloadDocument()}>
                    {downloading ? 'Downloading…' : <><Download />Download securely</>}
                  </Button>
                </div>
              </CardContent>
            </Card>
            <Card className="mb-4 py-0">
              <CardContent className="p-5 sm:p-7">
                <div className="mb-4"><div><h2 className="m-0 text-sm font-extrabold tracking-tight text-foreground">Review history</h2><p className="mb-0 mt-1 text-[11px] text-muted-foreground">Document approval and rejection decisions.</p></div></div>
                {query.data.reviews?.length ? (
                  <Table>
                    <TableHeader><TableRow><TableHead>Decision</TableHead><TableHead>Reviewer</TableHead><TableHead>Reason</TableHead><TableHead>Date</TableHead></TableRow></TableHeader>
                    <TableBody>{query.data.reviews.map((review, index) => (
                      <TableRow key={`${review.reviewedAt}-${index}`}>
                        <TableCell><StatusBadge status={review.decision} /></TableCell>
                        <TableCell>{review.reviewer.email}</TableCell>
                        <TableCell>{review.reason || 'Not provided'}</TableCell>
                        <TableCell>{new Date(review.reviewedAt).toLocaleString()}</TableCell>
                      </TableRow>
                    ))}</TableBody>
                  </Table>
                ) : (
                  <StateMessage title="No review history" description="This document has not been reviewed." />
                )}
              </CardContent>
            </Card>
            {query.data.status === 'PENDING' && (
              <div className="my-4 flex justify-end gap-2">
                <Button variant="outline" onClick={() => setAction('reject')}>Reject</Button>
                <Button onClick={() => setAction('approve')}>Approve document</Button>
              </div>
            )}
          </>
          );
        })() : null}
        <ConfirmationDialog
          open={action !== null}
          title={action === 'approve' ? 'Approve document' : 'Reject document'}
          description={action === 'approve' ? 'This will approve the pending compliance document.' : 'Provide a reason for rejecting this document.'}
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
