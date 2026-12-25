import Link from 'next/link';
import { ArrowLeft, BadgeCheck, CalendarDays, Leaf, Store } from 'lucide-react';
import SignInButton from '@/components/SignInButton';
import { getCurrentUser } from '@/lib/auth';
import type { AccountRole } from '@/lib/domain';

export const dynamic = 'force-dynamic';

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function first(value: string | string[] | undefined) { return (Array.isArray(value) ? value[0] : value) ?? ''; }

export default async function SignInPage({ searchParams }: PageProps) {
  const query = await searchParams;
  const requestedRole = first(query.role);
  const role: AccountRole = requestedRole === 'provider' ? 'provider' : 'customer';
  const rawReturnTo = first(query.returnTo);
  const returnTo = rawReturnTo.startsWith('/') && !rawReturnTo.startsWith('//')
    ? rawReturnTo
    : role === 'provider' ? '/dashboard' : '/account/bookings';
  const user = await getCurrentUser();
  const hasRole = Boolean(user?.roles.includes(role));
  const error = first(query.error);

  return (
    <main className="auth-page">
      <section className="auth-card">
        <Link className="breadcrumb" href="/"><ArrowLeft size={15} aria-hidden="true" />Back to Tend</Link>
        <div className="auth-card__mark"><Leaf size={22} aria-hidden="true" /></div>
        <p className="eyebrow">{role === 'provider' ? 'For independent providers' : 'A little time for you'}</p>
        <h1>{role === 'provider' ? 'Bring your business to Tend.' : 'Find a space for self-care.'}</h1>
        <p>{role === 'provider' ? 'Set up your service page, show people what you do, and manage bookings in one tidy place.' : 'Sign in to book local services, keep your appointments together, and find your next favourite.'}</p>
        {error === 'oauth' || error === 'authorization' ? <div className="auth-warning" role="alert">We couldn’t complete sign-in. Your account was not changed. Please try again.</div> : null}
        {hasRole ? (
          <div className="auth-existing"><BadgeCheck size={18} aria-hidden="true" /><span>You’re signed in as {user?.fullName || user?.email || 'a Tend member'}.</span><Link className="button button--primary button--wide" href={returnTo}>{role === 'provider' ? 'Open your provider space' : 'View your appointments'}</Link></div>
        ) : (
          <>
            <SignInButton role={role} returnTo={returnTo} />
            <p className="auth-card__footnote"><BadgeCheck size={14} aria-hidden="true" />Secure sign-in through your Manus account. First time here? This also creates your Tend account.</p>
          </>
        )}
        <div className="auth-switch">{role === 'provider' ? <><Store size={16} aria-hidden="true" /><span>Looking to book for yourself?</span><Link href={`/signin?role=customer&returnTo=${encodeURIComponent('/account/bookings')}`}>Sign in as a customer</Link></> : <><CalendarDays size={16} aria-hidden="true" /><span>Run an independent business?</span><Link href={`/signin?role=provider&returnTo=${encodeURIComponent('/dashboard')}`}>Set up as a provider</Link></>}</div>
      </section>
    </main>
  );
}
