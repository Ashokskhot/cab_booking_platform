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

const companySchema = z.object({
  companyName: z.string().trim().min(3, 'Enter at least 3 characters.').max(100),
  registrationNumber: z.string().max(50).optional(),
  contactPerson: z.string().max(150).optional(),
  contactEmail: z.union([z.email('Enter a valid contact email.'), z.literal('')]).optional(),
  email: z.email('Enter a valid account email.'),
  password: z.string().min(8, 'Use at least 8 characters.').max(100),
  phone: z.string().trim().min(7, 'Enter a valid phone number.').max(20),
  address: z.string().trim().min(1, 'Enter a business address.').max(500),
});

type CompanyValues = z.infer<typeof companySchema>;

const fields: Array<{
  name: keyof CompanyValues;
  label: string;
  type?: string;
  required?: boolean;
}> = [
  { name: 'companyName', label: 'Legal company name', required: true },
  { name: 'registrationNumber', label: 'Registration number' },
  { name: 'contactPerson', label: 'Contact person' },
  { name: 'contactEmail', label: 'Contact email', type: 'email' },
  { name: 'email', label: 'Login email', type: 'email', required: true },
  { name: 'password', label: 'Temporary password', type: 'password', required: true },
  { name: 'phone', label: 'Phone', required: true },
  { name: 'address', label: 'Business address', required: true },
];

export function CompanyCreateDialog({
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
  } = useForm<CompanyValues>({
    resolver: zodResolver(companySchema),
    defaultValues: {
      companyName: '',
      registrationNumber: '',
      contactPerson: '',
      contactEmail: '',
      email: '',
      password: '',
      phone: '',
      address: '',
    },
  });
  const mutation = useMutation({
    mutationFn: adminService.createCompany,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['companies'] });
      await queryClient.invalidateQueries({ queryKey: ['users'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      await queryClient.invalidateQueries({ queryKey: ['audit'] });
      toast.success('Company account created', 'The account is pending Super Admin approval.');
      reset();
      onOpenChange(false);
    },
    onError: (error) => toast.error(
      'Company account could not be created',
      apiErrorMessage(error, 'Check the details and try again.'),
    ),
  });

  useEffect(() => {
    if (!open) reset();
  }, [open, reset]);

  const submit = handleSubmit((values) => {
    mutation.mutate({
      ...values,
      registrationNumber: values.registrationNumber?.trim() || undefined,
      contactPerson: values.contactPerson?.trim() || undefined,
      contactEmail: values.contactEmail?.trim() || undefined,
    });
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[680px]">
        <DialogHeader>
          <DialogTitle>Add travel company</DialogTitle>
          <DialogDescription>
            Creates a company and login account. The company remains pending until approved.
          </DialogDescription>
        </DialogHeader>
        <DialogBody>
          <form
            id="company-create-form"
            className="grid gap-5"
            onSubmit={submit}
            noValidate
          >
            <div className="grid max-h-[min(60vh,560px)] grid-cols-1 gap-4 overflow-hidden px-0.5 py-1 sm:grid-cols-2">
              {fields.map((field) => (
                <div className="grid min-w-0 content-start gap-2" key={field.name}>
                  <label className="text-xs font-semibold text-foreground" htmlFor={`company-${field.name}`}>
                    {field.label}{field.required && <span aria-hidden="true"> *</span>}
                  </label>
                  <Input
                    id={`company-${field.name}`}
                    type={field.type ?? 'text'}
                    autoComplete={field.name === 'password' ? 'new-password' : undefined}
                    aria-invalid={Boolean(errors[field.name])}
                    aria-describedby={errors[field.name] ? `company-${field.name}-error` : undefined}
                    {...register(field.name)}
                  />
                  {errors[field.name] && (
                    <p className="-mt-1 mb-0 text-xs text-destructive" id={`company-${field.name}-error`} role="alert">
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
          <Button type="submit" form="company-create-form" disabled={mutation.isPending}>
            {mutation.isPending && <LoaderCircle className="animate-spin" aria-hidden="true" />}
            {mutation.isPending ? 'Creating…' : 'Create company'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
