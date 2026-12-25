import Image from 'next/image';
import Link from 'next/link';
import { ArrowDownRight, ArrowUpRight, BadgeCheck, CalendarCheck2, HeartHandshake, Leaf } from 'lucide-react';
import CategoryCard from '@/components/CategoryCard';
import ListingCard from '@/components/ListingCard';
import SearchBar from '@/components/SearchBar';
import { getCategories, getListings } from '@/lib/marketplace';
import { defaultCategories } from '@/lib/migrations';
import { SITE_ASSETS } from '@/lib/site-assets';
import type { Category, Listing } from '@/lib/domain';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  let categories: Category[] = defaultCategories;
  let featured: Listing[] = [];
  let directoryAvailable = true;
  try {
    categories = await getCategories();
    featured = await getListings({ limit: 4 });
  } catch {
    directoryAvailable = false;
  }

  const coreCategories = ['barber', 'beauty-salon', 'nail-technician']
    .map((slug) => categories.find((category) => category.slug === slug))
    .filter((category): category is Category => Boolean(category));
  const moreCategories = categories.filter((category) => !coreCategories.some((core) => core.slug === category.slug));

  return (
    <main>
      <section className="hero-section">
        <div className="shell hero-grid">
          <div className="hero-copy">
            <p className="eyebrow"><Leaf size={15} aria-hidden="true" />Good care, close to home</p>
            <h1>Find your next <span>feel-good</span> appointment.</h1>
            <p className="hero-copy__lead">A thoughtful little place to discover local barbers, beauty rooms and nail artists — and book a time that fits your day.</p>
            <div className="hero-trust-row">
              <span><BadgeCheck size={16} aria-hidden="true" /> Independent providers</span>
              <span><CalendarCheck2 size={16} aria-hidden="true" /> Real-time availability</span>
            </div>
            <Link className="text-link hero-explore-link" href="#explore">Explore the directory <ArrowDownRight size={17} aria-hidden="true" /></Link>
          </div>
          <div className="hero-visual">
            <Image className="hero-visual__image" src={SITE_ASSETS.hero} alt="A warm, light-filled independent beauty studio" width={1400} height={1050} priority unoptimized />
            <div className="hero-note"><span className="hero-note__icon"><HeartHandshake size={19} aria-hidden="true" /></span><span><strong>Care that feels personal</strong><small>Meet the people behind the chair</small></span></div>
            <div className="hero-stamp" aria-hidden="true"><span>Take</span><span>your</span><span>time</span><i>✳</i></div>
          </div>
        </div>
        <div className="shell search-shell"><SearchBar categories={categories} /></div>
      </section>

      <section className="section section--categories" id="explore">
        <div className="shell">
          <div className="section-heading">
            <div><p className="eyebrow">A good place to begin</p><h2>Find your kind of care</h2></div>
            <Link className="text-link" href="/category/all">See all categories <ArrowUpRight size={16} aria-hidden="true" /></Link>
          </div>
          <div className="category-grid">
            {coreCategories.map((category) => <CategoryCard category={category} key={category.slug} />)}
          </div>
          {moreCategories.length > 0 ? (
            <div className="category-more-row"><span>And a little more</span>{moreCategories.map((category) => <Link href={`/category/${category.slug}`} key={category.slug}><i aria-hidden="true">{category.icon}</i>{category.name}<ArrowUpRight size={14} aria-hidden="true" /></Link>)}</div>
          ) : null}
        </div>
      </section>

      <section className="section section--listings">
        <div className="shell">
          <div className="section-heading">
            <div><p className="eyebrow">Lovely people, lovely work</p><h2>Meet your next local favourite</h2></div>
            <Link className="text-link" href="/category/all">Browse all services <ArrowUpRight size={16} aria-hidden="true" /></Link>
          </div>
          {featured.length > 0 ? (
            <div className="listing-grid">{featured.map((listing) => <ListingCard listing={listing} key={listing.serviceId} />)}</div>
          ) : (
            <div className="directory-empty">
              <div className="directory-empty__mark"><Leaf size={21} aria-hidden="true" /></div>
              <div><h3>{directoryAvailable ? 'The directory is just getting started.' : 'We’re getting the directory ready.'}</h3><p>{directoryAvailable ? 'Are you a local barber, beauty professional or nail technician? This is a lovely place to meet your next client.' : 'Please try again in a little while. Providers can still explore the sign-up process.'}</p></div>
              <Link className="button button--outline" href="/provider/join">List your business <ArrowUpRight size={16} aria-hidden="true" /></Link>
            </div>
          )}
        </div>
      </section>

      <section className="provider-banner">
        <div className="shell provider-banner__inner">
          <div><p className="eyebrow eyebrow--light">For the people who make the day</p><h2>Your work deserves a lovely place to be found.</h2><p>Set up your independent service, share what you do and let local clients book with you.</p></div>
          <Link className="button button--cream" href="/provider/join">Bring your business to Tend <ArrowUpRight size={17} aria-hidden="true" /></Link>
          <span className="provider-banner__ornament" aria-hidden="true">✳</span>
        </div>
      </section>
    </main>
  );
}
