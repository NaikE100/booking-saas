import Link from 'next/link';
import { ArrowUpRight, CalendarCheck2, Eye, ImageUp, ListChecks, Store } from 'lucide-react';
import { getCurrentUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function ProviderJoinPage() {
  const user = await getCurrentUser();
  const hasProviderRole = Boolean(user?.roles.includes('provider'));
  const destination = '/dashboard';

  return (
    <main className="provider-join-page">
      <section className="provider-join-hero">
        <div className="shell provider-join-hero__inner">
          <div className="provider-join-hero__copy">
            <p className="eyebrow">Make your work easier to find</p>
            <h1>A good home for the work you do.</h1>
            <p>Bring your independent service to Tend. Build a thoughtful business page, add the details clients need and manage bookings in one place.</p>
            <Link className="button button--primary" href={hasProviderRole ? destination : `/signin?role=provider&returnTo=${encodeURIComponent(destination)}`}>
              {hasProviderRole ? 'Open your provider space' : 'Set up your provider account'} <ArrowUpRight size={17} aria-hidden="true" />
            </Link>
            <small>Already have an account? Sign in to add a provider role to it.</small>
            <Link className="provider-preview-link" href="/dashboard-preview"><Eye size={15} aria-hidden="true" /> Take a look at the provider dashboard</Link>
          </div>
          <div className="provider-join-art" aria-hidden="true"><div className="provider-join-art__circle"><Store size={54} strokeWidth={1.25} /></div><span className="provider-join-art__leaf">✳</span><span className="provider-join-art__note">Good people<br />deserve to be found.</span></div>
        </div>
      </section>
      <section className="shell onboarding-steps">
        <div className="section-heading"><div><p className="eyebrow">A small start, a lovely next step</p><h2>What you can do in your space</h2></div></div>
        <div className="step-grid">
          <article><span>01</span><Store size={22} aria-hidden="true" /><h3>Introduce your business</h3><p>Choose a category, add a description and share your location and contact details.</p></article>
          <article><span>02</span><ListChecks size={22} aria-hidden="true" /><h3>List what you offer</h3><p>Add a service name, a clear description, your price, how long it takes and a photo.</p></article>
          <article><span>03</span><CalendarCheck2 size={22} aria-hidden="true" /><h3>Set your opening times</h3><p>Show the days and hours customers can browse before they choose a real available slot.</p></article>
          <article><span>04</span><ImageUp size={22} aria-hidden="true" /><h3>Keep your work together</h3><p>Add a business photo and a small portfolio that helps clients know what to expect.</p></article>
        </div>
      </section>
    </main>
  );
}
