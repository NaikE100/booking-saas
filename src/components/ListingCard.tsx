import Link from 'next/link';
import Image from 'next/image';
import { ArrowUpRight, Clock3, MapPin } from 'lucide-react';
import type { Listing } from '@/lib/domain';
import { formatRand } from '@/lib/domain';

export default function ListingCard({ listing }: { listing: Listing }) {
  return (
    <article className="listing-card">
      <Link className="listing-card__media" href={`/book/${listing.serviceSlug}`} aria-label={`View ${listing.serviceTitle} at ${listing.providerName}`}>
        {listing.serviceImage ? (
          <Image className="listing-card__image" src={listing.serviceImage} alt={`${listing.serviceTitle} at ${listing.providerName}`} width={720} height={560} loading="lazy" unoptimized />
        ) : (
          <div className="listing-card__placeholder" aria-hidden="true"><span>{listing.categoryName}</span></div>
        )}
        <span className="listing-card__tag">{listing.categoryName}</span>
      </Link>
      <div className="listing-card__body">
        <div className="listing-card__title-row">
          <h3><Link href={`/book/${listing.serviceSlug}`}>{listing.serviceTitle}</Link></h3>
          <span className="listing-card__price">{formatRand(listing.servicePrice)}</span>
        </div>
        <p className="listing-card__provider">{listing.providerName}</p>
        <div className="listing-card__meta">
          <span><MapPin size={14} aria-hidden="true" />{listing.location || listing.city}</span>
          <span><Clock3 size={14} aria-hidden="true" />{listing.durationMins} min</span>
        </div>
        <Link className="listing-card__link" href={`/book/${listing.serviceSlug}`}>View availability <ArrowUpRight size={15} aria-hidden="true" /></Link>
      </div>
    </article>
  );
}
