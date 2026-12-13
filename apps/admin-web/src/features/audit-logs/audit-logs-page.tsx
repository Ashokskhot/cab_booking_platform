import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { PageHeading } from '@/components/page-heading';
import { Pagination } from '@/components/pagination';
import { SearchField } from '@/components/search-field';
import { StatusBadge } from '@/components/status-badge';
import { StateMessage } from '@/components/state-message';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { adminService } from '@/features/admin/services/admin.service';
import type { AuditLog } from '@/features/admin/types/admin.types';
import { useDebouncedValue } from '@/lib/use-debounced-value';

export function AuditLogsPage() {
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<AuditLog | null>(null);
  const [search, setSearch] = useState('');
  const [targetEntity, setTargetEntity] = useState('ALL');
  const [action, setAction] = useState('ALL');
  const debouncedSearch = useDebouncedValue(search.trim());
  const query = useQuery({
    queryKey: ['audit', page, debouncedSearch, targetEntity, action],
    queryFn: () => adminService.getAuditLog(page, 20, {
      search: debouncedSearch || undefined,
      targetEntity: targetEntity === 'ALL' ? undefined : targetEntity,
      action: action === 'ALL' ? undefined : action,
    }),
  });

  return (
    <div className="min-h-full">
        <PageHeading
          title="Audit logs"
          description="Review platform administrative actions and their targets."
        />
        <section className="overflow-hidden rounded-md border border-border bg-card shadow-none">
          <div className="flex flex-wrap items-center gap-2.5 border-b border-border bg-card p-3 sm:p-4">
            <SearchField
              value={search}
              onChange={(value) => { setSearch(value); setPage(1); }}
              placeholder="Search actor, target, or details"
              ariaLabel="Search audit logs"
            />
            <Select value={targetEntity} onValueChange={(value) => { setTargetEntity(value); setPage(1); }}>
              <SelectTrigger className="w-[calc(50%-0.3125rem)] sm:w-40"><SelectValue placeholder="Target entity" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All entities</SelectItem>
                <SelectItem value="COMPANY">Company</SelectItem>
                <SelectItem value="DRIVER_PROFILE">Driver</SelectItem>
                <SelectItem value="USER">User</SelectItem>
                <SelectItem value="VEHICLE">Vehicle</SelectItem>
                <SelectItem value="COMPLIANCE_DOCUMENT">Compliance document</SelectItem>
              </SelectContent>
            </Select>
            <Select value={action} onValueChange={(value) => { setAction(value); setPage(1); }}>
              <SelectTrigger className="w-[calc(50%-0.3125rem)] sm:w-[210px]"><SelectValue placeholder="Action" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All actions</SelectItem>
                <SelectItem value="COMPANY_CREATED_BY_ADMIN">Company created</SelectItem>
                <SelectItem value="COMPANY_APPROVED">Company approved</SelectItem>
                <SelectItem value="COMPANY_REJECTED">Company rejected</SelectItem>
                <SelectItem value="DRIVER_CREATED_BY_ADMIN">Driver created</SelectItem>
                <SelectItem value="DRIVER_VERIFIED">Driver verified</SelectItem>
                <SelectItem value="DRIVER_REJECTED">Driver rejected</SelectItem>
                <SelectItem value="USER_SUSPENDED">User suspended</SelectItem>
                <SelectItem value="USER_REACTIVATED">User reactivated</SelectItem>
                <SelectItem value="VEHICLE_APPROVED">Vehicle approved</SelectItem>
                <SelectItem value="VEHICLE_REJECTED">Vehicle rejected</SelectItem>
                <SelectItem value="DRIVER_DOCUMENT_APPROVED">Driver document approved</SelectItem>
                <SelectItem value="DRIVER_DOCUMENT_REJECTED">Driver document rejected</SelectItem>
                <SelectItem value="VEHICLE_DOCUMENT_APPROVED">Vehicle document approved</SelectItem>
                <SelectItem value="VEHICLE_DOCUMENT_REJECTED">Vehicle document rejected</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {query.isLoading ? (
            <Skeleton className="h-48 w-full rounded-none" />
          ) : query.isError ? (
            <StateMessage kind="error" title="Audit logs could not be loaded" description="Check the API connection and your Super Admin session." onRetry={() => void query.refetch()} />
          ) : !query.data?.items.length ? (
            <StateMessage title="No audit events" description="No administrative actions have been recorded." />
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Actor</TableHead>
                    <TableHead>Action</TableHead>
                    <TableHead>Target entity</TableHead>
                    <TableHead>Target</TableHead>
                    <TableHead aria-label="Actions" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {query.data.items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell>{new Date(item.createdAt).toLocaleString()}</TableCell>
                      <TableCell>{item.actor?.email ?? 'Unknown'}</TableCell>
                      <TableCell><StatusBadge status={item.action} /></TableCell>
                      <TableCell>{item.targetEntity.replaceAll('_', ' ')}</TableCell>
                      <TableCell>
                        <div className="grid gap-1">
                          <strong className="text-[11px] font-bold text-foreground">{item.target?.email ?? item.targetEntityId}</strong>
                          {item.target?.role && <span className="text-[10px] text-muted-foreground">{item.target.role}</span>}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="outline" size="sm" onClick={() => setSelected(item)}>Details</Button>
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
        <Dialog open={selected !== null} onOpenChange={(open) => !open && setSelected(null)}>
          <DialogContent className="max-w-155">
            <DialogHeader>
              <DialogTitle>Audit event details</DialogTitle>
              <DialogDescription>Administrative action record</DialogDescription>
            </DialogHeader>
            <DialogBody>
              {selected && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="grid min-w-0 gap-1.5 rounded-md border border-border bg-muted/50 p-3.5"><span className="text-[9px] font-bold tracking-wider text-muted-foreground uppercase">Action</span><strong className="break-words text-xs font-semibold text-foreground">{selected.action.replaceAll('_', ' ')}</strong></div>
                  <div className="grid min-w-0 gap-1.5 rounded-md border border-border bg-muted/50 p-3.5"><span className="text-[9px] font-bold tracking-wider text-muted-foreground uppercase">Date</span><strong className="break-words text-xs font-semibold text-foreground">{new Date(selected.createdAt).toLocaleString()}</strong></div>
                  <div className="grid min-w-0 gap-1.5 rounded-md border border-border bg-muted/50 p-3.5"><span className="text-[9px] font-bold tracking-wider text-muted-foreground uppercase">Actor</span><strong className="break-words text-xs font-semibold text-foreground">{selected.actor?.email ?? 'Unknown'}</strong></div>
                  <div className="grid min-w-0 gap-1.5 rounded-md border border-border bg-muted/50 p-3.5"><span className="text-[9px] font-bold tracking-wider text-muted-foreground uppercase">Target entity</span><strong className="break-words text-xs font-semibold text-foreground">{selected.targetEntity.replaceAll('_', ' ')}</strong></div>
                  <div className="grid min-w-0 gap-1.5 rounded-md border border-border bg-muted/50 p-3.5"><span className="text-[9px] font-bold tracking-wider text-muted-foreground uppercase">Target</span><strong className="break-words text-xs font-semibold text-foreground">{selected.target?.email ?? selected.targetEntityId}</strong></div>
                  <div className="grid min-w-0 gap-1.5 rounded-md border border-border bg-muted/50 p-3.5"><span className="text-[9px] font-bold tracking-wider text-muted-foreground uppercase">Details</span><strong className="break-words text-xs font-semibold text-foreground">{selected.details || 'No details'}</strong></div>
                </div>
              )}
            </DialogBody>
          </DialogContent>
        </Dialog>
    </div>
  );
}
