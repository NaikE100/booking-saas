import Link from 'next/link';
import { ArrowUpRight, CalendarDays, Leaf } from 'lucide-react';
import CustomerBookings from '@/components/CustomerBookings';
import SignInButton from '@/components/SignInButton';
import { getCurrentUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function AccountBookingsPage() {
  const user = await getCurrentUser();
  const hasCustomerRole = Boolean(user?.roles.includes('customer'));
  return (
    <main className="account-page">
      <section className="account-hero"><div className="shell account-hero__inner"><span className="account-hero__mark"><CalendarDays size={22} aria-hidden="true" /></span><div><p className="eyebrow">A little space for you</p><h1>Your appointments</h1><p>Keep upcoming times and booking updates in one calm place.</p></div><Link className="text-link" href="/category/all">Find another service <ArrowUpRight size={16} aria-hidden="true" /></Link></div></section>
      <section className="shell account-content">
        {hasCustomerRole ? <CustomerBookings /> : <div className="account-sign-in"><div className="auth-card__mark"><Leaf size={21} aria-hidden="true" /></div><h2>{user ? 'Add a customer account' : 'Sign in to see your appointments'}</h2><p>{user ? 'You are signed in, but this account has not been set up to book services yet.' : 'Create a secure Tend account to make bookings and keep your appointment updates together.'}</p><SignInButton role="customer" returnTo="/account/bookings" /></div>}
      </section>
    </main>
  );
}
