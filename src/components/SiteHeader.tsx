import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth';
import SignOutButton from '@/components/SignOutButton';

export default async function SiteHeader() {
  const user = await getCurrentUser();
  return (
    <header className="site-header">
      <div className="shell site-header__inner">
        <Link className="brand" href="/" aria-label="Tend home">
          <span className="brand__mark" aria-hidden="true">t</span>
          <span className="brand__word">tend<span>.</span></span>
        </Link>
        <nav className="site-nav" aria-label="Main navigation">
          <Link href="/category/all">Explore</Link>
          <Link href="/category/barber">Barbers</Link>
          <Link href="/category/beauty-salon">Beauty</Link>
          {user?.roles.includes('customer') ? <Link href="/account/bookings">My bookings</Link> : null}
          {user?.roles.includes('provider') ? <Link href="/dashboard">Provider space</Link> : <Link href="/provider/join">For providers</Link>}
        </nav>
        <div className="site-header__actions">
          {user ? (
            <>
              <Link className="header-account" href={user.roles.includes('provider') ? '/dashboard' : '/account/bookings'}>
                {user.fullName ? `Hi, ${user.fullName.split(' ')[0]}` : 'My account'}
              </Link>
              <SignOutButton />
            </>
          ) : (
            <Link className="button button--quiet button--small" href="/signin?role=customer">Sign in</Link>
          )}
        </div>
      </div>
    </header>
  );
}
