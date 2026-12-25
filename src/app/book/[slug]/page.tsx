import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Clock3, MapPin } from 'lucide-react';
import BookingPanel from '@/components/BookingPanel';
import { getCurrentUser } from '@/lib/auth';
import { getProviderProfile, getServiceBySlug } from '@/lib/marketplace';

export const dynamic = 'force-dynamic';

export default async function BookServicePage({ params }: PageProps<'/book/[slug]'>) {
  const { slug } = await params;
  let service: Awaited<ReturnType<typeof getServiceBySlug>> = null;
  try { service = await getServiceBySlug(slug); } catch { /* The directory may be temporarily unavailable. */ }
  if (!service) notFound();
  const [provider, user] = await Promise.all([
    getProviderProfile(service.providerSlug),
    getCurrentUser(),
  ]);
  const hasCustomerAccount = Boolean(user?.roles.includes('customer'));

  return (
    <main className="booking-page">
      <div className="shell booking-page__back"><Link className="breadcrumb" href={`/providers/${service.providerSlug}`}><ArrowLeft size={15} aria-hidden="true" />Back to {service.providerName}</Link></div>
      <div className="shell booking-layout">
        <div className="booking-service-details">
          <div className="booking-service-details__visual">
            {service.serviceImage ? <Image src={service.serviceImage} alt={service.serviceTitle} width={1000} height={760} className="booking-service-details__image" unoptimized /> : <div className="booking-service-details__placeholder" aria-hidden="true">{service.categoryName}</div>}
          </div>
          <p className="eyebrow">{service.categoryName} · {service.city}</p>
          <h1>{service.serviceTitle}</h1>
          <p className="booking-service-details__description">{service.serviceDescription}</p>
          <div className="booking-service-meta"><span><Clock3 size={16} aria-hidden="true" />{service.durationMins} minutes</span><span><MapPin size={16} aria-hidden="true" />{service.location}{service.location && service.city ? ', ' : ''}{service.city}</span></div>
          {provider ? <Link className="booking-provider-card" href={`/providers/${provider.slug}`}>
            {provider.imageUrl ? <Image src={provider.imageUrl} alt="" width={52} height={52} className="booking-provider-card__avatar" unoptimized /> : <span className="booking-provider-card__avatar booking-provider-card__avatar--fallback" aria-hidden="true">{provider.businessName.slice(0, 1)}</span>}
            <span><small>Provided by</small><strong>{provider.businessName}</strong><em>{provider.categoryName} · {provider.city}</em></span>
          </Link> : null}
        </div>
        <BookingPanel service={service} hasCustomerAccount={hasCustomerAccount} />
      </div>
    </main>
  );
}
