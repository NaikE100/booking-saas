import Link from 'next/link';
import { ArrowUpRight, Store } from 'lucide-react';
import ProviderDashboardClient from '@/components/ProviderDashboardClient';
import SignInButton from '@/components/SignInButton';
import { getCurrentUser } from '@/lib/auth';
import { getCategories } from '@/lib/marketplace';
import { defaultCategories } from '@/lib/migrations';
import type { Category } from '@/lib/domain';

export const dynamic = 'force-dynamic';

export default async function ProviderDashboardPage() {
  const user = await getCurrentUser();
  const hasProviderRole = Boolean(user?.roles.includes('provider'));
  if (!hasProviderRole) {
    return (
      <main className="dashboard-gate"><div className="gate-card"><div className="auth-card__mark"><Store size={22} aria-hidden="true" /></div><p className="eyebrow">Your independent space</p><h1>{user ? 'Add a provider account' : 'A good home for your business.'}</h1><p>{user ? 'You’re signed in, but this account is not set up as a provider yet. Continue with your Manus account to add the provider role.' : 'Sign in to create your provider profile, list services and manage bookings.'}</p>{user ? <Link className="button button--primary button--wide" href={`/signin?role=provider&returnTo=${encodeURIComponent('/dashboard')}`}>Continue as a provider <ArrowUpRight size={17} aria-hidden="true" /></Link> : <SignInButton role="provider" returnTo="/dashboard" />}</div></main>
    );
  }

  let categories: Category[] = defaultCategories;
  try { categories = await getCategories(); } catch { /* Static category options remain available while the directory reconnects. */ }
  return <main className="dashboard-page"><div className="shell"><ProviderDashboardClient categories={categories} /></div></main>;
}
