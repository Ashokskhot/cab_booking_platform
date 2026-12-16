import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogBody,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';

type ConfirmationDialogProps = {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  requireReason?: boolean;
  reasonLabel?: string;
  pending?: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (reason?: string) => void;
};

function ConfirmationDialogBody({
  title,
  description,
  confirmLabel,
  destructive,
  requireReason,
  reasonLabel,
  pending,
  onOpenChange,
  onConfirm,
}: Omit<ConfirmationDialogProps, 'open'>) {
  const [reason, setReason] = useState('');

  return (
    <DialogContent>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      <DialogBody>
        {requireReason && (
          <div className="grid gap-2">
            <label className="text-xs font-semibold text-foreground" htmlFor="confirmation-reason">{reasonLabel}</label>
            <Input
              id="confirmation-reason"
              value={reason}
              maxLength={1000}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Enter a reason"
            />
          </div>
        )}
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={() => onOpenChange(false)}>
          Cancel
        </Button>
        <Button
          variant={destructive ? 'destructive' : 'default'}
          disabled={pending || (requireReason && reason.trim().length === 0)}
          onClick={() => onConfirm(requireReason ? reason.trim() : undefined)}
        >
          {pending ? 'Please wait…' : confirmLabel}
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}

export function ConfirmationDialog({
  open,
  title,
  description,
  confirmLabel,
  destructive = false,
  requireReason = false,
  reasonLabel = 'Reason',
  pending = false,
  onOpenChange,
  onConfirm,
}: ConfirmationDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open ? (
        <ConfirmationDialogBody
          title={title}
          description={description}
          confirmLabel={confirmLabel}
          destructive={destructive}
          requireReason={requireReason}
          reasonLabel={reasonLabel}
          pending={pending}
          onOpenChange={onOpenChange}
          onConfirm={onConfirm}
        />
      ) : null}
    </Dialog>
  );
}
