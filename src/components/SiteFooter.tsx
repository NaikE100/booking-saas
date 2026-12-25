import Link from 'next/link';

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="shell site-footer__inner">
        <Link className="brand brand--footer" href="/"><span className="brand__mark" aria-hidden="true">t</span><span className="brand__word">tend<span>.</span></span></Link>
        <p>A softer way to find your next appointment.</p>
        <div className="site-footer__links"><Link href="/category/all">Browse services</Link><Link href="/provider/join">List your business</Link></div>
        <small>© {new Date().getFullYear()} Tend Marketplace</small>
      </div>
    </footer>
  );
}
