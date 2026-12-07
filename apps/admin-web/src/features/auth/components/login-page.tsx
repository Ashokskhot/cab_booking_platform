import { CarFront, LockKeyhole, ShieldCheck } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { BrandLockup } from '@/components/brand-lockup';
import { LoginForm } from './login-form';
import { useAuth } from '../hooks/use-auth';

export function LoginPage() {
  const { login } = useAuth();

  return (
    <main className="grid min-h-screen bg-white md:grid-cols-[minmax(0,1.04fr)_minmax(460px,0.96fr)]">
      <section className="relative hidden min-h-screen flex-col overflow-hidden bg-brand-navy p-8 text-white md:flex lg:p-14" aria-label="About Cab Booking Platform">
        <span className="pointer-events-none absolute -right-36 -bottom-60 size-[580px] rounded-full border border-white/[0.08]" aria-hidden="true" />
        <span className="pointer-events-none absolute -right-24 -bottom-40 size-[420px] rounded-full border border-white/[0.08]" aria-hidden="true" />
        <BrandLockup />
        <div className="relative z-10 mt-24 max-w-xl lg:mt-32">
          <p className="mb-4 flex items-center gap-2 text-[11px] font-bold tracking-[0.16em] text-blue-200 uppercase before:h-px before:w-6 before:bg-blue-300">Corporate mobility, coordinated</p>
          <h1 className="m-0 max-w-lg text-4xl leading-[1.08] font-extrabold tracking-[-0.05em] text-white lg:text-5xl">Move business forward.</h1>
          <p className="mt-5 max-w-lg text-sm leading-7 text-blue-100/80 lg:text-base">
            One clear view of the people and journeys that keep business
            moving. Manage your transportation network with confidence.
          </p>
        </div>
        <div className="relative z-10 mt-auto w-full max-w-[560px] py-10" aria-hidden="true">
          <svg className="h-auto w-full" viewBox="0 0 480 156" fill="none">
            <path
              d="M37 108h84c30 0 34-62 68-62h77c26 0 25 62 57 62h119"
              stroke="rgba(174, 202, 235, .62)"
              strokeWidth="2"
              strokeDasharray="5 7"
            />
            <path
              d="M37 108h84c30 0 34-62 68-62h77c26 0 25 62 57 62h119"
              stroke="rgba(174, 202, 235, .12)"
              strokeWidth="18"
            />
            <circle cx="37" cy="108" r="7" fill="#8FB3E0" />
            <circle cx="189" cy="46" r="7" fill="#8FB3E0" />
            <circle cx="323" cy="108" r="7" fill="#8FB3E0" />
            <circle cx="442" cy="108" r="7" fill="#8FB3E0" />
            <rect x="217" y="82" width="72" height="44" rx="12" fill="#294A74" />
            <path
              d="m229 96 8-10h31l10 10v15h-49V96Z"
              stroke="#E8F1FC"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <path d="M240 87v10m28-10v10" stroke="#E8F1FC" strokeWidth="2" />
            <circle cx="239" cy="112" r="5" fill="#AFC9E9" />
            <circle cx="269" cy="112" r="5" fill="#AFC9E9" />
            <rect x="12" y="15" width="114" height="28" rx="14" fill="rgba(255,255,255,.09)" />
            <circle cx="28" cy="29" r="4" fill="#9BC1F0" />
            <text x="40" y="33" fill="#DFEAF8" fontSize="10" fontFamily="sans-serif">
              Corporate pickup
            </text>
            <rect x="334" y="17" width="132" height="28" rx="14" fill="rgba(255,255,255,.09)" />
            <circle cx="350" cy="31" r="4" fill="#9BC1F0" />
            <text x="362" y="35" fill="#DFEAF8" fontSize="10" fontFamily="sans-serif">
              Trusted partners
            </text>
          </svg>
        </div>
        <div className="relative z-10 flex items-center gap-2 border-t border-white/10 pt-5 text-xs font-medium text-blue-100/75">
          <ShieldCheck size={16} aria-hidden="true" />
          <span>Built for business transportation teams</span>
        </div>
      </section>

      <section className="flex min-h-screen flex-col items-center justify-center bg-[#f4f6fb] px-5 py-10 sm:px-8 md:px-12" aria-label="Administrator sign in">
        <BrandLockup className="mb-8 text-brand-navy md:hidden [&>span:first-child]:border-[#d9e3f0] [&>span:first-child]:bg-[#eaf1f9] [&>span:first-child]:text-primary [&>span:last-child>small]:text-slate-500" />
        <Card className="w-full max-w-[440px] rounded-[20px] border-[#e5eaf2] bg-white p-7 shadow-[0_2px_6px_rgb(23_37_84_/_4%),0_16px_40px_rgb(23_37_84_/_7%)] sm:p-10" aria-labelledby="login-title">
          <p className="mb-4 flex items-center gap-2 text-[10px] font-extrabold tracking-[0.13em] text-primary uppercase">
            <CarFront size={15} aria-hidden="true" />
            Admin workspace
          </p>
          <h2 className="m-0 text-[1.65rem] font-extrabold tracking-[-0.04em] text-brand-navy" id="login-title">Welcome back</h2>
          <p className="mb-7 mt-2 text-sm leading-relaxed text-muted-foreground">
            Sign in with your active Super Admin account to manage platform
            operations.
          </p>
          <LoginForm onLogin={login} />
          <p className="mb-0 mt-7 flex items-center justify-center gap-2 text-xs text-slate-500">
            <LockKeyhole size={14} aria-hidden="true" />
            <span className="text-teal-700">Secure administrator access</span>
          </p>
        </Card>
      </section>
    </main>
  );
}
