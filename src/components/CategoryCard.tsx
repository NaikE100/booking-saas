import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import type { Category } from '@/lib/domain';
import { SITE_ASSETS } from '@/lib/site-assets';

const artwork: Record<string, { src: string; alt: string }> = {
  barber: { src: SITE_ASSETS.categories.barber, alt: 'A contemporary neighborhood barber at work' },
  'beauty-salon': { src: SITE_ASSETS.categories.beautySalon, alt: 'A calm, light-filled beauty studio' },
  'nail-technician': { src: SITE_ASSETS.categories.nails, alt: 'A nail artist creating a detailed manicure' },
};

export default function CategoryCard({ category }: { category: Category }) {
  const image = artwork[category.slug];
  return (
    <Link className="category-card" href={`/category/${category.slug}`}>
      <div className="category-card__image-wrap">
        {image ? <Image className="category-card__image" src={image.src} alt={image.alt} width={760} height={560} unoptimized /> : <div className="category-card__fallback" aria-hidden="true">{category.icon}</div>}
        <span className="category-card__arrow"><ArrowUpRight size={19} aria-hidden="true" /></span>
      </div>
      <div className="category-card__copy">
        <h3>{category.name}</h3>
        <p>{category.description}</p>
      </div>
    </Link>
  );
}
