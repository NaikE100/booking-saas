import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight, MapPin, Search, SlidersHorizontal } from 'lucide-react';
import ListingCard from '@/components/ListingCard';
import { defaultCategories } from '@/lib/migrations';
import { getCategories, getListings } from '@/lib/marketplace';
import { SITE_ASSETS } from '@/lib/site-assets';
import type { Category, Listing } from '@/lib/domain';

export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? '';
}

const categoryArt: Record<string, { src: string; alt: string }> = {
  barber: { src: SITE_ASSETS.categories.barber, alt: 'A contemporary neighborhood barber studio' },
  'beauty-salon': { src: SITE_ASSETS.categories.beautySalon, alt: 'A calm, light-filled beauty studio' },
  'nail-technician': { src: SITE_ASSETS.categories.nails, alt: 'A nail artist working on a detailed manicure' },
};

export async function generateMetadata({ params }: Pick<PageProps, 'params'>): Promise<Metadata> {
  const { slug } = await params;
  const categories = await getCategories().catch(() => defaultCategories);
  const category = categories.find((item) => item.slug === slug);
  return {
    title: category ? `${category.name} near you` : 'Browse local services',
    description: category?.description || 'Browse independent local personal-care providers on Tend.',
  };
}

export default async function CategoryDirectoryPage({ params, searchParams }: PageProps) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const selected = {
    q: first(query.q).slice(0, 80),
    location: first(query.location).slice(0, 80),
    date: first(query.date).slice(0, 10),
    maxPrice: first(query.maxPrice),
    category: first(query.category),
  };
  let categories: Category[] = defaultCategories;
  let listings: Listing[] = [];
  let directoryAvailable = true;
  try {
    categories = await getCategories();
    listings = await getListings({
      category: selected.category || (slug === 'all' ? undefined : slug),
      query: selected.q,
      location: selected.location,
      date: selected.date,
      maxPrice: selected.maxPrice ? Number(selected.maxPrice) : undefined,
      limit: 48,
    });
  } catch { directoryAvailable = false; }
  const category = slug === 'all' ? null : categories.find((item) => item.slug === slug) ?? null;
  if (slug !== 'all' && !category) {
    const known = defaultCategories.some((item) => item.slug === slug);
    if (!known) return <main className="directory-page"><div className="shell"><div className="empty-results"><h1>This category isn’t here yet.</h1><p>Browse all local services, or come back as more providers join Tend.</p><Link className="button button--primary" href="/category/all">Explore all services</Link></div></div></main>;
  }
  const activeCategory = categories.find((item) => item.slug === selected.category);
  const title = category?.name || activeCategory?.name || 'Find your kind of care';
  const art = category ? categoryArt[category.slug] : undefined;

  return (
    <main className="directory-page">
      <section className="directory-hero"><div className="shell directory-hero__inner">
        <div className="directory-hero__copy"><Link className="breadcrumb" href="/">Tend home</Link><p className="eyebrow">The local directory</p><h1>{slug === 'all' && !selected.category ? 'A little care, close to home.' : title}</h1><p>{category?.description || 'Explore thoughtful local services and independent providers. Find your kind of care, then choose a time that fits your day.'}</p><span className="directory-hero__subline">{listings.length ? `${listings.length} ${listings.length === 1 ? 'service' : 'services'} to explore` : 'Made for independent local providers'}</span></div>
        {art ? <Image className="directory-hero__image" src={art.src} alt={art.alt} width={720} height={520} unoptimized /> : <div className="directory-hero__image directory-hero__image--pattern" aria-hidden="true">✳</div>}
      </div></section>
      <section className="shell directory-results">
        <form className="filter-panel" action={category ? `/category/${category.slug}` : '/category/all'} method="get">
          <label className="filter-field"><span>Category</span><select name="category" defaultValue={selected.category || (category?.slug ?? '')}><option value="">All categories</option>{categories.map((item) => <option value={item.slug} key={item.slug}>{item.name}</option>)}</select></label>
          <label className="filter-field filter-field--wide"><span>Service or provider</span><input type="search" name="q" placeholder="Try ‘braids’ or ‘fade’" defaultValue={selected.q} /></label>
          <label className="filter-field"><span>Near</span><span className="input-with-icon"><MapPin size={15} aria-hidden="true" /><input type="search" name="location" placeholder="City or area" defaultValue={selected.location} /></span></label>
          <label className="filter-field"><span>Open on</span><input type="date" name="date" defaultValue={selected.date} /></label>
          <label className="filter-field"><span>Price up to (R)</span><input type="number" name="maxPrice" min="1" step="10" placeholder="Any" defaultValue={selected.maxPrice} /></label>
          <button className="button button--primary filter-submit" type="submit"><SlidersHorizontal size={15} aria-hidden="true" /><Search size={15} aria-hidden="true" />Apply filters</button>
        </form>
        <div className="results-heading"><div><p className="eyebrow">{directoryAvailable ? 'Find your next local favourite' : 'Directory connection'}</p><h2>{category ? `Services for ${category.name.toLowerCase()}` : selected.category ? `Services for ${title.toLowerCase()}` : 'Browse independent services'}</h2></div><span>{directoryAvailable ? `${listings.length} found` : 'Please try again shortly'}</span></div>
        {selected.date ? <p className="filter-note">Showing providers open on {selected.date}; choose a service to check exact appointment times.</p> : null}
        {listings.length ? <div className="listing-grid">{listings.map((listing) => <ListingCard key={listing.serviceId} listing={listing} />)}</div> : <div className="empty-results"><div className="empty-results__icon">{directoryAvailable ? <Search size={22} aria-hidden="true" /> : <span aria-hidden="true">✳</span>}</div><h3>{directoryAvailable ? 'Nothing here just yet.' : 'We’re having trouble reaching the directory.'}</h3><p>{directoryAvailable ? 'Try another category or clear a filter. Are you a local provider? You can add your services to the directory.' : 'Please try again in a little while. You can still start your provider profile.'}</p>{directoryAvailable ? <Link className="button button--outline" href="/provider/join">List your service <ArrowUpRight size={15} aria-hidden="true" /></Link> : <Link className="button button--primary" href="/provider/join">Join as a provider <ArrowUpRight size={15} aria-hidden="true" /></Link>}</div>}
      </section>
    </main>
  );
}
