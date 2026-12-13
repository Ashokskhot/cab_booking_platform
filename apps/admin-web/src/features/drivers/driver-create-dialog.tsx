import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { LoaderCircle } from 'lucide-react';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { useToast } from '@/components/toast-hooks';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { adminService } from '@/features/admin/services/admin.service';
import { apiErrorMessage } from '@/lib/api-error';

const driverSchema = z.object({
  name: z.string().trim().min(2, 'Enter at least 2 characters.').max(100),
  email: z.email('Enter a valid email address.'),
  password: z.string().min(8, 'Use at least 8 characters.').max(100),
  phone: z.string().trim().min(7, 'Enter a valid phone number.').max(20),
});

type DriverValues = z.infer<typeof driverSchema>;

const fields: Array<{
  name: keyof DriverValues;
  label: string;
  type?: string;
}> = [
  { name: 'name', label: 'Full name' },
  { name: 'email', label: 'Login email', type: 'email' },
  { name: 'password', label: 'Temporary password', type: 'password' },
  { name: 'phone', label: 'Phone' },
];

export function DriverCreateDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<DriverValues>({
    resolver: zodResolver(driverSchema),
    defaultValues: { name: '', email: '', password: '', phone: '' },
  });
  const mutation = useMutation({
    mutationFn: adminService.createDriver,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['drivers'] });
      await queryClient.invalidateQueries({ queryKey: ['users'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      await queryClient.invalidateQueries({ queryKey: ['audit'] });
      toast.success('Driver account created', 'The driver is pending verification.');
      reset();
      onOpenChange(false);
    },
    onError: (error) => toast.error(
      'Driver account could not be created',
      apiErrorMessage(error, 'Check the details and try again.'),
    ),
  });

  useEffect(() => {
    if (!open) reset();
  }, [open, reset]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-170">
        <DialogHeader>
          <DialogTitle>Add driver</DialogTitle>
          <DialogDescription>
            Creates a driver and login account. Verification is still required before activation.
          </DialogDescription>
        </DialogHeader>
        <DialogBody>
          <form
            id="driver-create-form"
            className="grid gap-5"
            onSubmit={handleSubmit((values) => mutation.mutate(values))}
            noValidate
          >
            <div className="grid max-h-[min(60vh,560px)] grid-cols-1 gap-4 overflow-hidden px-0.5 py-1 sm:grid-cols-2">
              {fields.map((field) => (
                <div className="grid min-w-0 content-start gap-2" key={field.name}>
                  <label className="text-xs font-semibold text-foreground" htmlFor={`driver-${field.name}`}>{field.label} *</label>
                  <Input
                    id={`driver-${field.name}`}
                    type={field.type ?? 'text'}
                    autoComplete={field.name === 'password' ? 'new-password' : undefined}
                    aria-invalid={Boolean(errors[field.name])}
                    aria-describedby={errors[field.name] ? `driver-${field.name}-error` : undefined}
                    {...register(field.name)}
                  />
                  {errors[field.name] && (
                    <p className="-mt-1 mb-0 text-xs text-destructive" id={`driver-${field.name}-error`} role="alert">
                      {errors[field.name]?.message}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </form>
        </DialogBody>
        <DialogFooter>
          <Button type="button" variant="outline" disabled={mutation.isPending} onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="driver-create-form" disabled={mutation.isPending}>
            {mutation.isPending && <LoaderCircle className="animate-spin" aria-hidden="true" />}
            {mutation.isPending ? 'Creating…' : 'Create driver'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
