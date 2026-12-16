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
import type { DriverDocumentItem } from '@/features/admin/types/admin.types';
import { apiErrorMessage } from '@/lib/api-error';

type DriverAction = 'verify' | 'reject' | 'suspend' | 'reactivate';

function DriverDocumentHistoryCard({
  title,
  description,
  emptyTitle,
  emptyDescription,
  documents,
}: {
  title: string;
  description: string;
  emptyTitle: string;
  emptyDescription: string;
  documents: DriverDocumentItem[];
}) {
  return (
    <Card className="mb-4 py-0">
      <CardContent className="p-5 sm:p-7">
        <div className="mb-4">
          <div>
            <h2 className="m-0 text-sm font-extrabold tracking-tight text-foreground">{title}</h2>
            <p className="mb-0 mt-1 text-[11px] text-muted-foreground">{description}</p>
          </div>
        </div>
        {documents.length ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Document type</TableHead>
                <TableHead>Review status</TableHead>
                <TableHead>Submitted</TableHead>
                <TableHead>Expires</TableHead>
                <TableHead>Rejection reason</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {documents.map((document) => (
                <TableRow
                  key={document.id}
                  className={document.status === 'REPLACED' ? 'opacity-75' : undefined}
                >
                  <TableCell>
                    <div className="grid gap-0.5">
                      <span>{document.documentType.replaceAll('_', ' ')}</span>
                      {document.replacesDocumentId && (
                        <Link
                          className="text-[10px] font-medium text-primary hover:underline"
                          to={`/compliance/${document.replacesDocumentId}`}
                        >
                          Replaces previous submission
                        </Link>
                      )}
                      {document.status === 'REPLACED' && (
                        <span className="text-[10px] text-muted-foreground">Superseded by newer version</span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell><StatusBadge status={document.status} /></TableCell>
                  <TableCell>{new Date(document.submittedAt).toLocaleDateString()}</TableCell>
                  <TableCell>{document.expiresAt ? new Date(document.expiresAt).toLocaleDateString() : 'No expiry'}</TableCell>
                  <TableCell>{document.rejectionReason || '—'}</TableCell>
                  <TableCell className="text-right">
                    <Button variant="outline" size="sm" asChild>
                      <Link to={`/compliance/${document.id}`}>Review</Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <StateMessage title={emptyTitle} description={emptyDescription} />
        )}
      </CardContent>
    </Card>
  );
}

export function DriverDetailPage() {
  const { driverId } = useParams();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [action, setAction] = useState<DriverAction | null>(null);
  const query = useQuery({
    queryKey: ['driver', driverId],
    queryFn: () => adminService.getDriver(driverId!),
    enabled: Boolean(driverId),
  });
  const mutation = useMutation({
    mutationFn: (reason?: string) => {
      if (action === 'verify') return adminService.verifyDriver(driverId!);
      if (action === 'reject') return adminService.rejectDriver(driverId!, reason!);
      if (action === 'suspend') return adminService.suspendUser(query.data!.user.id, reason!);
      return adminService.reactivateUser(query.data!.user.id, reason!);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['driver', driverId] });
      await queryClient.invalidateQueries({ queryKey: ['drivers'] });
      await queryClient.invalidateQueries({ queryKey: ['users'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      await queryClient.invalidateQueries({ queryKey: ['audit'] });
      toast.success('Driver updated', 'Driver account changes were saved.');
      setAction(null);
    },
    onError: (error) => toast.error(
      'Driver could not be updated',
      apiErrorMessage(error, 'Refresh the page and try again.'),
    ),
  });

  return (
    <div className="min-h-full">
      <PageHeading
        title="Driver details"
        description="Personal profile, vehicle history, compliance documents, and administrative activity."
        actions={<Button variant="outline" asChild><Link to="/drivers"><ArrowLeft />Back to drivers</Link></Button>}
      />
      {query.isLoading ? (
        <Skeleton className="mb-4 h-64 w-full" />
      ) : query.isError ? (
        <StateMessage
          kind="error"
          title="Driver could not be loaded"
          description="The driver profile request failed."
          onRetry={() => void query.refetch()}
        />
      ) : query.data ? (
        <>
          <Card className="mb-4 py-0">
            <CardContent className="p-5 sm:p-7">
              <div className="mb-5 flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-start">
                <div>
                  <p className="mb-1 text-[10px] font-extrabold tracking-[0.12em] text-primary uppercase">Driver profile</p>
                  <h2 className="m-0 text-xl font-extrabold tracking-tight text-foreground">{query.data.name}</h2>
                  <p className="mb-0 mt-1 text-xs text-muted-foreground">{query.data.user.email}</p>
                </div>
                <div className="flex flex-wrap justify-start gap-2 sm:justify-end">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="text-[10px] font-semibold text-muted-foreground">Onboarding</span>
                    <StatusBadge status={query.data.onboardingStatus} />
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="text-[10px] font-semibold text-muted-foreground">Account</span>
                    <StatusBadge status={query.data.user.status} />
                  </span>
                  {query.data.eligibility && (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="text-[10px] font-semibold text-muted-foreground">Dispatch</span>
                      <StatusBadge
                        status={query.data.eligibility.dispatchEligible ? 'APPROVED' : 'PENDING'}
                        label={query.data.eligibility.dispatchEligible ? 'Eligible' : 'Not eligible'}
                      />
                    </span>
                  )}
                </div>
              </div>
              {query.data.rejectionReason && (
                <StateMessage
                  kind="error"
                  title="Driver onboarding rejected"
                  description={query.data.rejectionReason}
                />
              )}
              {query.data.onboardingStatus === 'PENDING_REVIEW' &&
                query.data.verificationHistory?.some((entry) => entry.decision === 'REJECTED') && (
                  <StateMessage
                    title="Resubmitted for review"
                    description="This driver previously had a rejected onboarding submission and has resubmitted updated details."
                  />
                )}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  ['Phone', query.data.phone],
                  ['Address', [query.data.address, query.data.city, query.data.state, query.data.postalCode].filter(Boolean).join(', ')],
                  ['Country', query.data.country],
                  ['Driving experience', query.data.drivingExperienceYears === null || query.data.drivingExperienceYears === undefined ? null : `${query.data.drivingExperienceYears} years`],
                  ['Languages', query.data.languages.join(', ')],
                  ['Emergency contact', [query.data.emergencyContactName, query.data.emergencyContactPhone].filter(Boolean).join(' · ')],
                  ['Onboarding submitted', query.data.onboardingSubmittedAt ? new Date(query.data.onboardingSubmittedAt).toLocaleString() : null],
                  ['Dispatch eligibility', query.data.eligibility ? (query.data.eligibility.dispatchEligible ? 'Eligible for dispatch' : 'Not eligible for dispatch') : null],
                  ['Registered', new Date(query.data.createdAt).toLocaleString()],
                ].map(([label, value]) => (
                  <div className="grid min-w-0 gap-1.5 rounded-md border border-border bg-muted/50 p-3.5" key={label}>
                    <span className="text-[9px] font-bold tracking-wider text-muted-foreground uppercase">{label}</span>
                    <strong className="wrap-break-word text-xs font-semibold leading-relaxed text-foreground">{value || 'Not provided'}</strong>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {query.data.eligibility && (
            <Card className="mb-4 py-0">
              <CardContent className="p-5 sm:p-7">
                <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                  <div>
                    <h2 className="m-0 text-sm font-extrabold tracking-tight text-foreground">Onboarding & dispatch eligibility</h2>
                    <p className="mb-0 mt-1 text-[11px] text-muted-foreground">Bottom-up checklist: documents and vehicle must be approved before driver onboarding approval.</p>
                  </div>
                  <StatusBadge status={query.data.eligibility.canApproveDriverOnboarding ? 'APPROVED' : 'PENDING'} />
                </div>
                <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-md border border-border bg-muted/40 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold tracking-wider text-muted-foreground uppercase">Profile completeness</span>
                      <StatusBadge status={query.data.eligibility.profileComplete ? 'APPROVED' : 'PENDING'} />
                    </div>
                    <p className="mb-0 mt-2 text-xs text-muted-foreground">
                      {query.data.eligibility.profileComplete
                        ? 'All mandatory driver profile fields are complete.'
                        : `Missing: ${query.data.eligibility.missingProfileFields.join(', ')}`}
                    </p>
                  </div>
                  <div className="rounded-md border border-border bg-muted/40 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold tracking-wider text-muted-foreground uppercase">Dispatch eligibility</span>
                      <StatusBadge
                        status={query.data.eligibility.dispatchEligible ? 'APPROVED' : 'PENDING'}
                        label={query.data.eligibility.dispatchEligible ? 'Eligible' : 'Not eligible'}
                      />
                    </div>
                    {query.data.eligibility.dispatchEligible ? (
                      <p className="mb-0 mt-2 text-xs text-muted-foreground">
                        Driver meets all active onboarding, vehicle, and document requirements.
                      </p>
                    ) : query.data.eligibility.dispatchBlockers.length ? (
                      <ul className="mb-0 mt-2 list-disc space-y-1 pl-4 text-xs text-muted-foreground">
                        {query.data.eligibility.dispatchBlockers.map((blocker) => (
                          <li key={blocker}>{blocker}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mb-0 mt-2 text-xs text-muted-foreground">Requirements incomplete.</p>
                    )}
                  </div>
                </div>
                {query.data.eligibility.approvalBlockers.length > 0 && (
                  <StateMessage
                    title="Approval prerequisites remaining"
                    description={query.data.eligibility.approvalBlockers.join(' • ')}
                  />
                )}
                <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
                  <div>
                    <h3 className="mb-2 text-xs font-bold tracking-wider text-muted-foreground uppercase">Mandatory driver documents</h3>
                    <Table>
                      <TableHeader><TableRow><TableHead>Requirement</TableHead><TableHead>Status</TableHead><TableHead>Expiry</TableHead><TableHead /></TableRow></TableHeader>
                      <TableBody>
                        {query.data.eligibility.driverDocuments.map((doc) => (
                          <TableRow key={doc.documentType}>
                            <TableCell>{doc.label}</TableCell>
                            <TableCell><StatusBadge status={doc.status} /></TableCell>
                            <TableCell>{doc.expiresAt ? new Date(doc.expiresAt).toLocaleDateString() : '—'}</TableCell>
                            <TableCell className="text-right">
                              {doc.documentId ? (
                                <Button variant="outline" size="sm" asChild><Link to={`/compliance/${doc.documentId}`}>Review</Link></Button>
                              ) : (
                                <span className="text-[10px] text-muted-foreground">Not uploaded</span>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                  <div>
                    <h3 className="mb-2 text-xs font-bold tracking-wider text-muted-foreground uppercase">Mandatory vehicle documents</h3>
                    <Table>
                      <TableHeader><TableRow><TableHead>Requirement</TableHead><TableHead>Status</TableHead><TableHead>Expiry</TableHead><TableHead /></TableRow></TableHeader>
                      <TableBody>
                        {query.data.eligibility.vehicleDocuments.map((doc) => (
                          <TableRow key={doc.documentType}>
                            <TableCell>{doc.label}</TableCell>
                            <TableCell><StatusBadge status={doc.status} /></TableCell>
                            <TableCell>{doc.expiresAt ? new Date(doc.expiresAt).toLocaleDateString() : '—'}</TableCell>
                            <TableCell className="text-right">
                              {doc.documentId ? (
                                <Button variant="outline" size="sm" asChild><Link to={`/compliance/${doc.documentId}`}>Review</Link></Button>
                              ) : (
                                <span className="text-[10px] text-muted-foreground">Not uploaded</span>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          <Card className="mb-4 py-0">
            <CardContent className="p-5 sm:p-7">
              <div className="mb-4">
                <div><h2 className="m-0 text-sm font-extrabold tracking-tight text-foreground">Vehicle history</h2><p className="mb-0 mt-1 text-[11px] text-muted-foreground">Current and replaced vehicle records.</p></div>
              </div>
              {query.data.vehicles.length ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Registration</TableHead><TableHead>Vehicle</TableHead><TableHead>Vehicle status</TableHead><TableHead>Verification</TableHead><TableHead>Registered</TableHead><TableHead /></TableRow></TableHeader>
                  <TableBody>{query.data.vehicles.map((vehicle) => (
                    <TableRow key={vehicle.id}>
                      <TableCell><strong>{vehicle.registrationNumber}</strong></TableCell>
                      <TableCell>{[vehicle.manufacturer, vehicle.model].filter(Boolean).join(' ') || vehicle.vehicleType}</TableCell>
                      <TableCell><StatusBadge status={vehicle.status} /></TableCell>
                      <TableCell><StatusBadge status={vehicle.verificationStatus} /></TableCell>
                      <TableCell>{new Date(vehicle.createdAt).toLocaleDateString()}</TableCell>
                      <TableCell className="text-right"><Button variant="outline" size="sm" asChild><Link to={`/vehicles/${vehicle.id}`}>View</Link></Button></TableCell>
                    </TableRow>
                  ))}</TableBody>
                </Table>
              ) : (
                <StateMessage title="No vehicle history" description="This driver has not registered a vehicle." />
              )}
            </CardContent>
          </Card>

          <DriverDocumentHistoryCard
            title="Driver documents"
            description="Private driver document content is accessed through the secure review flow."
            emptyTitle="No driver documents"
            emptyDescription="This driver has not submitted any driver compliance documents."
            documents={query.data.documents}
          />

          <DriverDocumentHistoryCard
            title="Current vehicle documents"
            description="Compliance documents attached to the driver's current vehicle."
            emptyTitle="No vehicle documents"
            emptyDescription="No compliance documents are attached to the current vehicle."
            documents={query.data.vehicleDocuments ?? []}
          />

          <Card className="mb-4 py-0">
            <CardContent className="p-5 sm:p-7">
              <div className="mb-4">
                <div><h2 className="m-0 text-sm font-extrabold tracking-tight text-foreground">Onboarding verification history</h2><p className="mb-0 mt-1 text-[11px] text-muted-foreground">Immutable submission, resubmission, approval, and rejection history.</p></div>
              </div>
              {query.data.verificationHistory?.length ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Decision</TableHead><TableHead>Actor</TableHead><TableHead>Reason / Remarks</TableHead><TableHead>Date</TableHead></TableRow></TableHeader>
                  <TableBody>{query.data.verificationHistory.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell><StatusBadge status={item.decision} /></TableCell>
                      <TableCell>{item.actor.email}</TableCell>
                      <TableCell>{item.reason || '—'}</TableCell>
                      <TableCell>{new Date(item.createdAt).toLocaleString()}</TableCell>
                    </TableRow>
                  ))}</TableBody>
                </Table>
              ) : (
                <StateMessage title="No verification history" description="This driver has not yet submitted onboarding for review." />
              )}
            </CardContent>
          </Card>

          <Card className="mb-4 py-0">
            <CardContent className="p-5 sm:p-7">
              <div className="mb-4">
                <div><h2 className="m-0 text-sm font-extrabold tracking-tight text-foreground">Administrative activity</h2><p className="mb-0 mt-1 text-[11px] text-muted-foreground">Audited changes made to this driver profile.</p></div>
              </div>
              {query.data.activity.length ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Action</TableHead><TableHead>Actor</TableHead><TableHead>Details</TableHead><TableHead>Date</TableHead></TableRow></TableHeader>
                  <TableBody>{query.data.activity.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell><StatusBadge status={item.action} /></TableCell>
                      <TableCell>{item.actor.email}</TableCell>
                      <TableCell>{item.details || '—'}</TableCell>
                      <TableCell>{new Date(item.createdAt).toLocaleString()}</TableCell>
                    </TableRow>
                  ))}</TableBody>
                </Table>
              ) : (
                <StateMessage title="No administrative activity" description="No audit events have been recorded for this driver." />
              )}
            </CardContent>
          </Card>

          {query.data.user.status === 'PENDING_VERIFICATION' &&
            query.data.onboardingStatus === 'PENDING_REVIEW' && (
              <div className="my-4 flex justify-end gap-2">
                <Button variant="outline" onClick={() => setAction('reject')}>Reject onboarding</Button>
                <Button
                  disabled={!query.data.eligibility?.canApproveDriverOnboarding}
                  onClick={() => setAction('verify')}
                >
                  Approve driver onboarding
                </Button>
              </div>
            )}
          {query.data.user.status === 'ACTIVE' && (
            <div className="my-4 flex justify-end gap-2">
              <Button variant="destructive" onClick={() => setAction('suspend')}>Suspend account</Button>
            </div>
          )}
          {query.data.user.status === 'SUSPENDED' && (
            <div className="my-4 flex justify-end gap-2">
              <Button onClick={() => setAction('reactivate')}>Reactivate account</Button>
            </div>
          )}
        </>
      ) : null}
      <ConfirmationDialog
        open={action !== null}
        title={action === 'verify' ? 'Verify driver' : action === 'reject' ? 'Reject driver' : action === 'suspend' ? 'Suspend driver account' : 'Reactivate driver account'}
        description={action === 'verify' ? 'This activates the pending driver account.' : action === 'reject' ? 'Provide a reason for rejecting this driver.' : action === 'suspend' ? 'Provide a reason for suspending this driver account.' : 'Provide a reason for reactivating this driver account.'}
        confirmLabel={action === 'verify' ? 'Verify' : action === 'reject' ? 'Reject' : action === 'suspend' ? 'Suspend' : 'Reactivate'}
        destructive={action === 'reject' || action === 'suspend'}
        requireReason={action !== 'verify'}
        pending={mutation.isPending}
        onOpenChange={(open) => {
          if (!open && !mutation.isPending) setAction(null);
        }}
        onConfirm={(reason) => mutation.mutate(reason)}
      />
    </div>
  );
}
