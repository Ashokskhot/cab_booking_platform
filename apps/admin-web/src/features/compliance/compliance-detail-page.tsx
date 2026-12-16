import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Download } from 'lucide-react';
import { useParams, Link } from 'react-router-dom';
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

function extensionForMimeType(mimeType?: string): string {
  switch (mimeType) {
    case 'application/pdf':
      return '.pdf';
    case 'image/jpeg':
      return '.jpg';
    case 'image/png':
      return '.png';
    default:
      return '';
  }
}

function buildDownloadFilename(documentId: string, documentType?: string, mimeType?: string): string {
  const slug = documentType ? documentType.toLowerCase().replaceAll('_', '-') : 'file';
  return `compliance-document-${slug}-${documentId}${extensionForMimeType(mimeType)}`;
}

function isPreviewableMimeType(mimeType?: string): boolean {
  return mimeType === 'application/pdf' || mimeType === 'image/jpeg' || mimeType === 'image/png';
}

function DocumentBlobMedia({
  blob,
  mimeType,
  label,
}: {
  blob: Blob;
  mimeType: string;
  label: string;
}) {
  const imageRef = useRef<HTMLImageElement | null>(null);
  const frameRef = useRef<HTMLIFrameElement | null>(null);

  useEffect(() => {
    if (typeof URL.createObjectURL !== 'function') return;
    const objectUrl = URL.createObjectURL(blob);
    const target = mimeType === 'application/pdf' ? frameRef.current : imageRef.current;
    if (target) {
      target.src = objectUrl;
    }

    return () => {
      if (target) {
        target.removeAttribute('src');
      }
      if (typeof URL.revokeObjectURL === 'function') {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [blob, mimeType]);

  if (mimeType === 'application/pdf') {
    return (
      <iframe
        ref={frameRef}
        title={`${label} preview`}
        className="h-[520px] w-full rounded-md border border-border bg-muted/20"
      />
    );
  }

  return (
    <img
      ref={imageRef}
      alt={`${label} preview`}
      className="max-h-[520px] w-full rounded-md border border-border bg-muted/20 object-contain"
    />
  );
}

export function ComplianceDetailPage() {
  const { documentId } = useParams();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [action, setAction] = useState<'approve' | 'reject' | null>(null);
  const [downloadError, setDownloadError] = useState('');
  const [downloading, setDownloading] = useState(false);
  const [mountTimeMs] = useState(() => Date.now());
  const query = useQuery({
    queryKey: ['document', documentId],
    queryFn: () => adminService.getDocument(documentId!),
    enabled: Boolean(documentId),
  });
  const previewEnabled = Boolean(
    documentId && query.data && isPreviewableMimeType(query.data.mimeType),
  );
  const previewQuery = useQuery({
    queryKey: ['document-content', documentId, query.data?.updatedAt],
    queryFn: async () => {
      const response = await adminService.downloadDocument(documentId!);
      return response.data as Blob;
    },
    enabled: previewEnabled,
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
      const blob = previewQuery.data ?? (await adminService.downloadDocument(documentId!)).data as Blob;
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = buildDownloadFilename(
        documentId!,
        query.data?.documentType,
        query.data?.mimeType,
      );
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
          const doc = query.data;
          const ownerDriver = getDocumentDriver(doc);
          const referenceTimeMs = query.dataUpdatedAt || mountTimeMs;
          const isExpiredPending =
            doc.status === 'PENDING' &&
            Boolean(doc.expiresAt && new Date(doc.expiresAt).getTime() <= referenceTimeMs);
          const metadataItems: Array<{ label: string; content: React.ReactNode }> = [
            { label: 'Submitted', content: new Date(doc.submittedAt).toLocaleString() },
            { label: 'Expiry', content: doc.expiresAt ? new Date(doc.expiresAt).toLocaleDateString() : 'No expiry' },
            { label: 'MIME type', content: doc.mimeType },
            { label: 'File size', content: `${Math.round(doc.sizeBytes / 1024)} KB` },
            {
              label: 'Replacement of',
              content: doc.replacesDocumentId ? (
                <Link className="font-semibold text-primary hover:underline" to={`/compliance/${doc.replacesDocumentId}`}>
                  View previous submission{doc.replaces ? ` (${doc.replaces.status})` : ''}
                </Link>
              ) : 'Not a replacement',
            },
            {
              label: 'Superseded by',
              content: doc.replacedBy ? (
                <Link className="font-semibold text-primary hover:underline" to={`/compliance/${doc.replacedBy.id}`}>
                  View newer replacement ({doc.replacedBy.status})
                </Link>
              ) : 'Current version',
            },
            { label: 'Vehicle', content: doc.vehicle?.registrationNumber || 'Not applicable' },
            { label: 'Reviewed', content: doc.reviewedAt ? new Date(doc.reviewedAt).toLocaleString() : 'Not reviewed' },
            { label: 'Rejection reason', content: doc.rejectionReason || 'None' },
          ];
          return (
          <>
            <Card className="mb-4 py-0">
              <CardContent className="p-5 sm:p-7">
                <div className="mb-5 flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-start">
                  <div>
                    <p className="mb-1 text-[10px] font-extrabold tracking-[0.12em] text-primary uppercase">
                      {doc.vehicle ? 'Vehicle compliance document' : 'Driver compliance document'}
                    </p>
                    <h2 className="m-0 text-xl font-extrabold tracking-tight text-foreground">{doc.documentType.replaceAll('_', ' ')}</h2>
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
                      {doc.vehicle ? (
                        <>
                          {' · Vehicle: '}
                          <Link className="font-semibold text-primary hover:underline" to={`/vehicles/${doc.vehicle.id}`}>
                            {doc.vehicle.registrationNumber}
                          </Link>
                        </>
                      ) : null}
                    </p>
                  </div>
                  <StatusBadge status={doc.status} />
                </div>
                {isExpiredPending && (
                  <StateMessage
                    kind="error"
                    title="Document expired"
                    description="This pending document is past its expiry date and cannot be approved. Reject it so the driver can submit an updated copy."
                  />
                )}
                {doc.replaces?.rejectionReason && (
                  <div className="mb-4 rounded-md border border-border bg-muted/40 p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
                        Previous rejection feedback
                      </span>
                      <Link className="text-xs font-semibold text-primary hover:underline" to={`/compliance/${doc.replaces.id}`}>
                        Inspect replaced document
                      </Link>
                    </div>
                    <p className="mb-0 mt-1.5 text-xs text-foreground">{doc.replaces.rejectionReason}</p>
                  </div>
                )}
                {downloadError && <StateMessage kind="error" title="Download unavailable" description={downloadError} />}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {metadataItems.map(({ label, content }) => (
                    <div className="grid min-w-0 gap-1.5 rounded-md border border-border bg-muted/50 p-3.5" key={label}>
                      <span className="text-[9px] font-bold tracking-wider text-muted-foreground uppercase">{label}</span>
                      <strong className="wrap-break-word text-xs font-semibold leading-relaxed text-foreground">{content}</strong>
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
                <div className="mb-4">
                  <div>
                    <h2 className="m-0 text-sm font-extrabold tracking-tight text-foreground">Document preview</h2>
                    <p className="mb-0 mt-1 text-[11px] text-muted-foreground">Authenticated inline preview for Super Admin verification.</p>
                  </div>
                </div>
                {!previewEnabled ? (
                  <StateMessage
                    title="Inline preview unavailable"
                    description="Use Download securely to inspect this file type locally."
                  />
                ) : previewQuery.isLoading ? (
                  <Skeleton className="h-72 w-full" />
                ) : previewQuery.isError ? (
                  <StateMessage
                    kind="error"
                    title="Preview unavailable"
                    description="The private document preview could not be loaded."
                    onRetry={() => void previewQuery.refetch()}
                  />
                ) : previewQuery.data && typeof URL.createObjectURL === 'function' ? (
                  <DocumentBlobMedia
                    blob={previewQuery.data}
                    mimeType={doc.mimeType}
                    label={doc.documentType.replaceAll('_', ' ')}
                  />
                ) : (
                  <StateMessage
                    title="Preview ready on download"
                    description="Inline preview URL could not be initialized in this environment. Use Download securely instead."
                  />
                )}
              </CardContent>
            </Card>
            <Card className="mb-4 py-0">
              <CardContent className="p-5 sm:p-7">
                <div className="mb-4"><div><h2 className="m-0 text-sm font-extrabold tracking-tight text-foreground">Review history</h2><p className="mb-0 mt-1 text-[11px] text-muted-foreground">Document approval and rejection decisions.</p></div></div>
                {doc.reviews?.length ? (
                  <Table>
                    <TableHeader><TableRow><TableHead>Decision</TableHead><TableHead>Reviewer</TableHead><TableHead>Reason</TableHead><TableHead>Date</TableHead></TableRow></TableHeader>
                    <TableBody>{doc.reviews.map((review, index) => (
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
            {doc.status === 'PENDING' && (
              <div className="my-4 flex justify-end gap-2">
                <Button variant="outline" onClick={() => setAction('reject')}>Reject</Button>
                <Button disabled={isExpiredPending} onClick={() => setAction('approve')}>Approve document</Button>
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
