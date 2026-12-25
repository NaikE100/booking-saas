import { MapPin, Search, SlidersHorizontal } from 'lucide-react';
import type { Category } from '@/lib/domain';

export default function SearchBar({ categories, compact = false }: { categories: Category[]; compact?: boolean }) {
  return (
    <form className={`search-panel${compact ? ' search-panel--compact' : ''}`} action="/category/all" method="get">
      <label className="search-field search-field--service">
        <span className="search-field__label">I’m looking for</span>
        <select name="category" defaultValue="">
          <option value="">Any service</option>
          {categories.map((category) => <option value={category.slug} key={category.slug}>{category.name}</option>)}
        </select>
      </label>
      <label className="search-field search-field--keyword">
        <span className="search-field__label">Service or provider</span>
        <input name="q" type="search" placeholder="Try ‘braids’ or ‘fade’" />
      </label>
      <label className="search-field search-field--location">
        <span className="search-field__label">Near</span>
        <span className="search-field__input-with-icon"><MapPin size={16} aria-hidden="true" /><input name="location" type="search" placeholder="City or neighbourhood" /></span>
      </label>
      <details className="search-more">
        <summary aria-label="More filters"><SlidersHorizontal size={18} /><span>Filters</span></summary>
        <div className="search-more__popover">
          <label>Available on<input name="date" type="date" /></label>
          <label>Maximum price (R)<input name="maxPrice" type="number" min="1" step="10" placeholder="Any" /></label>
        </div>
      </details>
      <button className="button button--primary search-submit" type="submit"><Search size={17} aria-hidden="true" />Find a service</button>
    </form>
  );
}
