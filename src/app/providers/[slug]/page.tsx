import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, Clock3, MapPin, Phone, Store } from 'lucide-react';
import { notFound } from 'next/navigation';
import { getProviderProfile } from '@/lib/marketplace';
import { formatRand } from '@/lib/domain';

export const dynamic = 'force-dynamic';

interface PageProps { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const provider = await getProviderProfile(slug).catch(() => null);
  if (!provider) return { title: 'Local provider' };
  return {
    title: provider.businessName,
    description: `${provider.businessName} — ${provider.categoryName} in ${provider.city}. Browse services and book on Tend.`,
  };
}

export default async function ProviderProfilePage({ params }: PageProps) {
  const { slug } = await params;
  const provider = await getProviderProfile(slug).catch(() => null);
  if (!provider) notFound();

  return (
    <main className="provider-profile-page">
      <section className="provider-profile-hero"><div className="shell provider-profile-hero__inner">
        <div className="provider-profile-hero__art">{provider.imageUrl ? <Image className="provider-avatar-image" src={provider.imageUrl} alt={`${provider.businessName} profile`} width={240} height={240} unoptimized /> : <span className="provider-avatar-fallback" aria-hidden="true">{provider.businessName.charAt(0).toUpperCase()}</span>}</div>
        <div className="provider-profile-hero__copy"><p className="eyebrow"><Store size={14} aria-hidden="true" />{provider.categoryName}</p><h1>{provider.businessName}</h1><p className="provider-profile-hero__location"><MapPin size={15} aria-hidden="true" />{provider.location}{provider.location && provider.city ? ', ' : ''}{provider.city}</p><p>{provider.description}</p>{provider.contactPhone ? <a className="provider-profile-hero__note" href={`tel:${provider.contactPhone.replace(/[^+\d]/g, '')}`}><Phone size={13} aria-hidden="true" />{provider.contactPhone}</a> : <span className="provider-profile-hero__note">Independent provider · Book directly on Tend</span>}</div>
      </div></section>
      <section className="shell provider-profile-content">
        <div className="section-heading"><div><p className="eyebrow">Care, with a little thought behind it</p><h2>Services from {provider.businessName}</h2></div><span>{provider.services.length} {provider.services.length === 1 ? 'service' : 'services'}</span></div>
        {provider.services.length ? <div className="provider-service-list">{provider.services.map((service) => <article className="provider-service" key={service.id}>
          {service.imageUrl ? <Image className="provider-service__image" src={service.imageUrl} alt={service.title} width={420} height={340} unoptimized /> : <div className="provider-service__art" aria-hidden="true">{provider.categoryName}</div>}
          <div className="provider-service__details"><h3>{service.title}</h3><p>{service.description}</p><span className="service-meta"><Clock3 size={14} aria-hidden="true" />{service.durationMins} minutes</span></div>
          <div className="provider-service__action"><strong>{formatRand(service.priceZar)}</strong><Link className="button button--primary button--small" href={`/book/${service.slug}`}>Choose a time <ArrowRight size={14} aria-hidden="true" /></Link></div>
        </article>)}</div> : <div className="empty-results"><div className="empty-results__icon"><Store size={22} aria-hidden="true" /></div><h3>Services are coming soon.</h3><p>{provider.businessName} has set up their provider page. Check back for available appointments.</p><Link className="text-link" href="/category/all">Explore other services <ArrowUpRight size={15} aria-hidden="true" /></Link></div>}
        {provider.media.length ? <section className="provider-gallery"><div className="section-heading"><div><p className="eyebrow">A peek at the space</p><h2>Work & atmosphere</h2></div></div><div className="gallery-grid">{provider.media.map((item) => <figure key={item.id}><Image src={`/manus-storage/${item.storageKey}`} alt={item.altText || `${provider.businessName} portfolio photo`} width={650} height={520} unoptimized /><figcaption>{item.altText || provider.businessName}</figcaption></figure>)}</div></section> : null}
      </section>
    </main>
  );
}
