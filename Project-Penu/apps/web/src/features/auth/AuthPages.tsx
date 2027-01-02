import { forgotPasswordSchema, loginSchema, registerSchema, resetPasswordSchema, safeLocalPath } from '@temo/shared';
import { BadgeDollarSign, Lock, RotateCcw, ShieldCheck, Store, Truck, UserRound, UserCog } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, Navigate, Outlet, useNavigate, useSearchParams } from 'react-router-dom';
import { authApi } from '../../api/endpoints';
import { ApiError } from '../../api/http';
import { Footer } from '../../components/layout/Footer';
import { Logo } from '../../components/layout/Header';
import { cn } from '../../lib/utils';
import { Button } from '../../components/ui/Button';
import { Field, Input } from '../../components/ui/Form';
import { useToast } from '../../components/ui/Toast';
import { useAuth } from './AuthContext';

/** Minimal page frame for sign-in: logo + "All data will be encrypted" bar, then the site footer (no search header), as on the original site. */
export function AuthLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <div className="border-b border-[#e6e6e6]">
        <div className="container-x flex h-[70px] items-center gap-6">
          <Logo />
          <span className="flex items-center gap-1.5 text-[14px] font-medium text-trust"><Lock size={15} />All data will be encrypted</span>
        </div>
      </div>
      <main className="flex-1"><Outlet /></main>
      <Footer />
    </div>
  );
}

const PROMISES = [
  { icon: BadgeDollarSign, title: 'Price adjustment', sub: 'Within 30 days' },
  { icon: Truck, title: 'Free shipping', sub: 'On standard orders $10+' },
  { icon: RotateCcw, title: 'Free returns', sub: 'Up to 90 days' },
  { icon: ShieldCheck, title: 'Delivery guarantee', sub: 'Refund for any issue' },
];

function AuthShell({ title, children, side }: { title: string; children: ReactNode; side?: ReactNode }) {
  return (
    <div className="mx-auto max-w-[930px] px-4 pb-16 pt-10">
      <h1 className="text-center text-[20px] font-bold">{title}</h1>
      <div className="mt-1 flex items-center justify-center gap-1 text-[14px] text-trust"><Lock size={13} fill="currentColor" />All data is safeguarded</div>
      <div className="mt-6 grid grid-cols-2 gap-y-2 bg-trust-soft px-4 py-3 md:grid-cols-4 md:divide-x md:divide-[#cfe8c9]">
        {PROMISES.map(({ icon: I, title: t, sub }) => (
          <div key={t} className="flex items-center justify-center gap-2 px-2">
            <I size={20} className="shrink-0 text-trust" strokeWidth={1.8} />
            <span className="leading-tight"><span className="block text-[12px] font-bold text-trust">{t}</span><span className="block text-[11px] text-trust">{sub}</span></span>
          </div>
        ))}
      </div>
      <div className={cn('mt-6 grid gap-8', side && 'md:grid-cols-[1fr_auto_1fr]')}>
        <div className="md:pt-5">{children}</div>
        {side && <div className="hidden flex-col items-center md:flex"><span className="w-px flex-1 bg-[#e6e6e6]" /><span className="py-2 text-[13px] text-[#555]">OR</span><span className="w-px flex-1 bg-[#e6e6e6]" /></div>}
        {side && <div className="space-y-3">{side}</div>}
      </div>
      <p className="mt-8 text-center text-[13px] text-[#333]">By continuing, you agree to our <Link to="/help/terms" className="font-semibold text-[#0a58ca] underline">Terms of Use</Link> and <Link to="/help/privacy" className="font-semibold text-[#0a58ca] underline">Privacy Policy</Link>.</p>
    </div>
  );
}

const pill = 'flex h-11 w-full items-center justify-center gap-3 rounded-full border border-[#222] bg-white text-[15px] font-medium hover:bg-[#f7f7f7]';

const fieldErrors = (e: unknown) => (e instanceof ApiError && e.details && typeof e.details === 'object' ? e.details : {});

export function LoginPage() {
  const { login, user } = useAuth();
  const [params] = useSearchParams();
  const next = safeLocalPath(params.get('next'));
  const navigate = useNavigate();
  const toast = useToast();
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to={next} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = loginSchema.safeParse(form);
    if (!parsed.success) { setErrors(Object.fromEntries(parsed.error.issues.map((i) => [i.path[0], i.message]))); return; }
    setErrors({}); setError(''); setBusy(true);
    try { const u = await login(form.email, form.password); toast(`Welcome back, ${u.name.split(' ')[0]}!`); navigate(next, { replace: true }); }
    catch (err) { setError(err instanceof Error ? err.message : 'Sign in failed'); setErrors(fieldErrors(err)); }
    finally { setBusy(false); }
  };
  const demo = async (email: string, password: string) => {
    setForm({ email, password }); setErrors({}); setError(''); setBusy(true);
    try { const u = await login(email, password); toast(`Welcome back, ${u.name.split(' ')[0]}!`); navigate(next, { replace: true }); }
    catch (err) { setError(err instanceof Error ? err.message : 'Sign in failed'); }
    finally { setBusy(false); }
  };
  const demos = [
    { icon: UserRound, label: 'Continue as demo shopper', email: 'shopper@temo.test', pw: 'Shopper123!' },
    { icon: Store, label: 'Continue as demo seller', email: 'seller1@temo.test', pw: 'Seller123!' },
    { icon: UserCog, label: 'Continue as demo admin', email: 'admin@temo.test', pw: 'Admin123!' },
  ];

  return (
    <AuthShell title="Sign in / Register" side={<>
      {demos.map((d) => <button key={d.email} type="button" disabled={busy} onClick={() => demo(d.email, d.pw)} className={pill}><d.icon size={20} strokeWidth={1.8} />{d.label}</button>)}
      <Link to={`/register?next=${encodeURIComponent(next)}`} className={pill}>Create a new account</Link>
    </>}>
      <form onSubmit={submit} className="space-y-4 [&_.label]:!text-[16px] [&_.label]:!font-semibold [&_.label]:!text-ink" noValidate>
        <Field label="Please enter your email address" error={errors.email}><Input type="email" autoComplete="email" className="h-11 rounded-md !border-[#222]" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} invalid={!!errors.email} /></Field>
        <Field label="Password" error={errors.password}><Input type="password" autoComplete="current-password" className="h-11 rounded-md !border-[#222]" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} invalid={!!errors.password} /></Field>
        {error && <div className="rounded-lg bg-[#fdecec] px-3 py-2 text-[13px] text-danger" role="alert">{error}</div>}
        <Button type="submit" block size="lg" loading={busy}>Continue</Button>
      </form>
      <p className="mt-4 text-center text-[13px]"><Link to="/forgot-password" className="text-[#555] underline">Forgot your password?</Link></p>
      <p className="mt-2 text-center text-[13px] text-[#555] md:hidden">New to Penu? <Link to={`/register?next=${encodeURIComponent(next)}`} className="font-semibold text-brand">Create an account</Link></p>
    </AuthShell>
  );
}

export function RegisterPage() {
  const { register, user } = useAuth();
  const [params] = useSearchParams();
  const next = safeLocalPath(params.get('next'));
  const navigate = useNavigate();
  const toast = useToast();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to={next} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = registerSchema.safeParse(form);
    if (!parsed.success) { setErrors(Object.fromEntries(parsed.error.issues.map((i) => [i.path[0], i.message]))); return; }
    setErrors({}); setError(''); setBusy(true);
    try { await register(form.name, form.email, form.password); toast('Account created — your $33 coupon bundle is ready!'); navigate(next, { replace: true }); }
    catch (err) { setError(err instanceof Error ? err.message : 'Registration failed'); setErrors(fieldErrors(err)); }
    finally { setBusy(false); }
  };
  return (
    <AuthShell title="Create your Penu account">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Full name" error={errors.name}><Input autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} invalid={!!errors.name} /></Field>
        <Field label="Email" error={errors.email}><Input type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} invalid={!!errors.email} /></Field>
        <Field label="Password" error={errors.password} hint="At least 8 characters with a letter and a number"><Input type="password" autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} invalid={!!errors.password} /></Field>
        {error && <div className="rounded-lg bg-[#fdecec] px-3 py-2 text-[13px] text-danger" role="alert">{error}</div>}
        <Button type="submit" block size="lg" loading={busy}>Register</Button>
        <p className="text-center text-[13px] text-trust">Get ${33} in new shopper coupons when you register.</p>
      </form>
      <p className="mt-4 text-center text-[14px]">Already have an account? <Link to={`/login?next=${encodeURIComponent(next)}`} className="font-semibold text-brand hover:underline">Sign in</Link></p>
    </AuthShell>
  );
}

const issuesByField = (issues: { path: PropertyKey[]; message: string }[]) => Object.fromEntries(issues.map((i) => [String(i.path[0]), i.message]));

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = forgotPasswordSchema.safeParse({ email });
    if (!parsed.success) { setError(parsed.error.issues[0].message); return; }
    setError(''); setBusy(true);
    try { setSent((await authApi.forgotPassword(parsed.data.email)).message); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not send the link'); }
    finally { setBusy(false); }
  };
  return (
    <AuthShell title="Reset your password">
      <div className="mx-auto max-w-md">
        {sent ? (
          <div className="space-y-3 text-[14px]" role="status">
            <p className="font-semibold">{sent}</p>
            <p>The link works once, for 30 minutes.</p>
            <p className="rounded-lg bg-[#f6f6f6] p-3 text-[13px] text-[#555]">Demo note: this project has no mail server. The message is saved as a text file in the folder <code>apps/server/outbox</code>.</p>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4" noValidate>
            <p className="text-[14px] text-[#555]">Enter the email address of your account and we will send you a link to choose a new password.</p>
            <Field label="Email" error={error}><Input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} invalid={!!error} /></Field>
            <Button type="submit" block size="lg" loading={busy}>Send reset link</Button>
          </form>
        )}
        <p className="mt-4 text-center text-[14px]"><Link to="/login" className="font-semibold text-brand hover:underline">Back to sign in</Link></p>
      </div>
    </AuthShell>
  );
}

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const navigate = useNavigate();
  const toast = useToast();
  const [form, setForm] = useState({ password: '', repeat: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = resetPasswordSchema.safeParse({ token, newPassword: form.password });
    if (!parsed.success) {
      const found = issuesByField(parsed.error.issues);
      setErrors(found); setError(found.token ? 'This link is not complete. Ask for a new one.' : '');
      return;
    }
    if (form.password !== form.repeat) { setErrors({ repeat: 'The passwords are not the same' }); return; }
    setErrors({}); setError(''); setBusy(true);
    try { await authApi.resetPassword(token, form.password); toast('Password changed. Sign in with the new one.'); navigate('/login', { replace: true }); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not change the password'); setErrors(fieldErrors(err)); }
    finally { setBusy(false); }
  };
  return (
    <AuthShell title="Choose a new password">
      <form onSubmit={submit} className="mx-auto max-w-md space-y-4" noValidate>
        <Field label="New password" error={errors.newPassword} hint="At least 8 characters with a letter and a number"><Input type="password" autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} invalid={!!errors.newPassword} /></Field>
        <Field label="Repeat the new password" error={errors.repeat}><Input type="password" autoComplete="new-password" value={form.repeat} onChange={(e) => setForm({ ...form, repeat: e.target.value })} invalid={!!errors.repeat} /></Field>
        {error && <div className="rounded-lg bg-[#fdecec] px-3 py-2 text-[13px] text-danger" role="alert">{error} <Link to="/forgot-password" className="underline">Ask for a new link</Link></div>}
        <Button type="submit" block size="lg" loading={busy}>Change password</Button>
      </form>
    </AuthShell>
  );
}
