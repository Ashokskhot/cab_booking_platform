import { ShieldCheck } from 'lucide-react';
import { LoginForm } from './login-form';
import { useAuth } from '../hooks/use-auth';

export function LoginPage() {
  const { login } = useAuth();

  return (
    <main className="auth-page">
      <section className="login-card" aria-labelledby="login-title">
        <div className="brand-mark" aria-hidden="true">
          <ShieldCheck size={25} strokeWidth={2.2} />
        </div>
        <p className="eyebrow">CAB BOOKING PLATFORM</p>
        <h1 id="login-title">Admin portal</h1>
        <p className="login-intro">
          Sign in with your active Super Admin account to manage platform
          operations.
        </p>
        <LoginForm onLogin={login} />
        <p className="security-note">
          <span aria-hidden="true">●</span> Secure administrator access
        </p>
      </section>
    </main>
  );
}
