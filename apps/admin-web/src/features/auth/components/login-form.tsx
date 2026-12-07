import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { AlertCircle, Eye, EyeOff, LoaderCircle } from 'lucide-react';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useOptionalToast } from '@/components/toast-provider';
import { safeAuthError } from '../services/auth.service';

const loginSchema = z.object({
  email: z.email('Enter a valid email address.'),
  password: z.string().min(1, 'Enter your password.'),
});

type LoginValues = z.infer<typeof loginSchema>;

export function LoginForm({
  onLogin,
}: {
  onLogin: (email: string, password: string) => Promise<void>;
}) {
  const [formError, setFormError] = useState<string | null>(null);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const toast = useOptionalToast();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const submit = handleSubmit(async ({ email, password }) => {
    setFormError(null);
    try {
      await onLogin(email, password);
      toast.success('Signed in', 'Welcome to the administration portal.');
    } catch (error) {
      const message = safeAuthError(error);
      setFormError(message);
      toast.error('Sign in failed', message);
    }
  });

  return (
    <form className="grid gap-3" onSubmit={submit} noValidate>
      <label className="text-xs font-semibold text-slate-700" htmlFor="email">Email address</label>
      <Input
        id="email"
        autoComplete="username"
        type="email"
        inputMode="email"
        placeholder="name@company.com"
        {...register('email')}
        aria-invalid={Boolean(errors.email)}
        aria-describedby={errors.email ? 'email-error' : undefined}
      />
      {errors.email && (
        <p id="email-error" className="-mt-1 mb-1 text-xs text-destructive" role="alert">
          {errors.email.message}
        </p>
      )}

      <label className="mt-2 text-xs font-semibold text-slate-700" htmlFor="password">Password</label>
      <div className="relative">
        <Input
          id="password"
          className="pr-12"
          autoComplete="current-password"
          type={passwordVisible ? 'text' : 'password'}
          placeholder="Enter your password"
          {...register('password')}
          aria-invalid={Boolean(errors.password)}
          aria-describedby={errors.password ? 'password-error' : undefined}
        />
        <button
          type="button"
          className="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-brand-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onClick={() => setPasswordVisible((visible) => !visible)}
          aria-label={passwordVisible ? 'Hide password' : 'Show password'}
          aria-pressed={passwordVisible}
        >
          {passwordVisible ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </div>
      {errors.password && (
        <p id="password-error" className="-mt-1 mb-1 text-xs text-destructive" role="alert">
          {errors.password.message}
        </p>
      )}

      {formError && (
        <p className="flex items-start gap-2 rounded-xl border border-red-100 bg-red-50 px-3 py-2.5 text-xs leading-relaxed text-red-800" role="alert">
          <AlertCircle size={16} aria-hidden="true" />
          <span>{formError}</span>
        </p>
      )}
      <Button type="submit" className="mt-2 h-12 w-full rounded-xl" disabled={isSubmitting}>
        {isSubmitting && <LoaderCircle className="animate-spin" aria-hidden="true" />}
        {isSubmitting ? 'Signing in…' : 'Sign in'}
      </Button>
    </form>
  );
}
