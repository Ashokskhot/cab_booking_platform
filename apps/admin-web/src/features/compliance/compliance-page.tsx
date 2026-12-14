import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { FileCheck2, RotateCcw } from 'lucide-react';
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
import { getDocumentDriver } from '@/features/compliance/document-owner';
import { useDebouncedValue } from '@/lib/use-debounced-value';

export function CompliancePage() {
  const [page, setPage] = useState(1);
  const [searchParams, setSearchParams] = useSearchParams();
  const status = ['ALL', 'PENDING', 'APPROVED', 'REJECTED', 'EXPIRED', 'REPLACED'].find(
    (value) => value === searchParams.get('status'),
  ) ?? 'ALL';
  const [documentType, setDocumentType] = useState('ALL');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search.trim());
  const hasFilters = status !== 'ALL' || documentType !== 'ALL' || search.length > 0;
  const query = useQuery({
    queryKey: ['documents', page, status, documentType, debouncedSearch],
    queryFn: () =>
      adminService.listDocuments({
        page,
        limit: 20,
        status: status === 'ALL' ? undefined : status,
        documentType: documentType === 'ALL' ? undefined : documentType,
        search: debouncedSearch || undefined,
      }),
  });

  function updateStatus(value: string) {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      if (value === 'ALL') next.delete('status');
      else next.set('status', value);
      return next;
    }, { replace: true });
    setPage(1);
  }

  function clearFilters() {
    setSearch('');
    setDocumentType('ALL');
    updateStatus('ALL');
  }

  return (
    <div className="min-h-full">
      <PageHeading
        title="Compliance documents"
        description="Review submitted driver and vehicle documents."
      />
      <section className="overflow-hidden rounded-md border border-border bg-card shadow-none" aria-labelledby="compliance-registry-title">
        <div className="flex min-h-[78px] items-center justify-between gap-4 p-4 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-[14px] bg-accent text-accent-foreground"><FileCheck2 size={18} aria-hidden="true" /></span>
            <div>
              <h2 className="m-0 text-[13px] font-extrabold tracking-tight text-foreground" id="compliance-registry-title">Document registry</h2>
              <p className="mb-0 mt-1 text-[10px] text-muted-foreground">Search and review submitted compliance records.</p>
            </div>
          </div>
          {query.isLoading ? (
            <Skeleton className="h-7 w-20 rounded-full" />
          ) : query.data ? (
            <span className="shrink-0 rounded-full border border-border bg-muted px-2.5 py-1.5 text-[10px] font-bold text-muted-foreground" aria-live="polite">
              {new Intl.NumberFormat().format(query.data.meta.total)} {query.data.meta.total === 1 ? 'document' : 'documents'}
            </span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 border-y border-border bg-card p-3 sm:p-4">
          <SearchField
            value={search}
            onChange={(value) => { setSearch(value); setPage(1); }}
            placeholder="Search driver, email, or vehicle"
            ariaLabel="Search compliance documents"
          />
          <Select value={status} onValueChange={updateStatus}>
            <SelectTrigger className="w-[calc(50%-0.3125rem)] sm:w-[165px]">
              <SelectValue placeholder="Document status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All statuses</SelectItem>
              <SelectItem value="PENDING">Pending</SelectItem>
              <SelectItem value="APPROVED">Approved</SelectItem>
              <SelectItem value="REJECTED">Rejected</SelectItem>
              <SelectItem value="EXPIRED">Expired</SelectItem>
              <SelectItem value="REPLACED">Replaced</SelectItem>
            </SelectContent>
          </Select>
          <Select value={documentType} onValueChange={(value) => { setDocumentType(value); setPage(1); }}>
            <SelectTrigger className="w-[calc(50%-0.3125rem)] sm:w-[200px]">
              <SelectValue placeholder="Document type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All document types</SelectItem>
              {[
                'DRIVING_LICENCE','IDENTITY_PROOF','ADDRESS_PROOF','PAN','OTHER_DRIVER',
                'VEHICLE_REGISTRATION','VEHICLE_INSURANCE','VEHICLE_FITNESS','VEHICLE_PERMIT','VEHICLE_PUC',
              ].map((type) => <SelectItem key={type} value={type}>{type.replaceAll('_', ' ')}</SelectItem>)}
            </SelectContent>
          </Select>
          {hasFilters && (
            <Button className="ml-auto text-muted-foreground hover:text-primary" variant="ghost" size="sm" onClick={clearFilters}>
              <RotateCcw size={14} aria-hidden="true" />
              Clear filters
            </Button>
          )}
        </div>

        {query.isLoading ? (
          <div className="grid px-3.5 sm:px-4.5" aria-label="Loading compliance documents">
            {Array.from({ length: 5 }, (_, index) => (
              <div className="grid min-h-14.5 grid-cols-[minmax(0,1fr)_minmax(90px,0.6fr)] items-center gap-3 border-b border-border sm:grid-cols-[minmax(140px,1fr)_minmax(140px,1.2fr)_minmax(70px,0.5fr)] sm:gap-5" key={index}>
                <Skeleton className="h-3 max-w-40 rounded-md" />
                <Skeleton className="hidden h-3 rounded-md sm:block" />
                <Skeleton className="h-3 max-w-20 rounded-md" />
              </div>
            ))}
          </div>
        ) : query.isError ? (
          <StateMessage kind="error" title="Documents could not be loaded" description="Check the API connection and your Super Admin session." onRetry={() => void query.refetch()} />
        ) : !query.data?.items.length ? (
          <StateMessage title="No documents found" description="No compliance documents match the current filters." />
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Document</TableHead>
                  <TableHead>Owner / Driver</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Submitted</TableHead>
                  <TableHead>Expires</TableHead>
                  <TableHead aria-label="Actions" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {query.data.items.map((document) => {
                  const driver = getDocumentDriver(document);
                  return (
                    <TableRow key={document.id}>
                      <TableCell>
                        <div className="flex items-center gap-2.5">
                          <span className="grid size-[30px] shrink-0 place-items-center rounded-[10px] bg-accent text-accent-foreground"><FileCheck2 size={15} aria-hidden="true" /></span>
                          <div className="grid gap-0.5">
                            <strong className="text-[11px] font-bold text-foreground">{document.documentType.replaceAll('_', ' ')}</strong>
                            <span className="text-[10px] text-muted-foreground">
                              {document.vehicle ? `Vehicle: ${document.vehicle.registrationNumber}` : 'Driver profile'}
                            </span>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="grid gap-1">
                          <strong className="text-[11px] font-bold text-foreground">{driver?.name ?? 'Unknown driver'}</strong>
                          <span className="text-[10px] text-muted-foreground">{driver?.user.email ?? '—'}</span>
                        </div>
                      </TableCell>
                      <TableCell><StatusBadge status={document.status} /></TableCell>
                      <TableCell>{new Date(document.submittedAt).toLocaleDateString()}</TableCell>
                      <TableCell>{document.expiresAt ? new Date(document.expiresAt).toLocaleDateString() : 'No expiry'}</TableCell>
                      <TableCell className="text-right">
                        <Button variant="outline" size="sm" asChild>
                          <Link to={`/compliance/${document.id}`}>Review</Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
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
    </div>
  );
}
