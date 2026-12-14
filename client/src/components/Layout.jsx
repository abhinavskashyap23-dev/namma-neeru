import { useEffect } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useSession } from '../session.jsx';

const NAV = {
  citizen: [
    ['/bookings', 'My bookings'],
    ['/complaints', 'Complaints'],
  ],
  operator: [
    ['/jobs', 'Open jobs'],
    ['/bookings', 'My jobs'],
    ['/complaints', 'Complaints'],
  ],
  official: [
    ['/overview', 'Overview'],
    ['/complaints', 'Complaints'],
    ['/operators', 'Operators'],
    ['/bookings', 'Bookings'],
    ['/prices', 'Price caps'],
  ],
  admin: [
    ['/overview', 'Overview'],
    ['/users', 'Users'],
    ['/operators', 'Operators'],
    ['/audit', 'Audit log'],
  ],
};

export default function Layout() {
  const { session, user, signOut } = useSession();
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0); // braces matter: newer Chrome returns a promise here, which React would call as cleanup
  }, [pathname]);

  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="top">
        <Link to="/" className="brand">
          <span lang="kn">ನಮ್ಮ ನೀರು</span>
          <span>Namma Neeru</span>
        </Link>
        {user && (
          <nav className="main-nav" aria-label="Main">
            {NAV[user.role].map(([to, label]) => (
              <NavLink key={to} to={to}>
                {label}
              </NavLink>
            ))}
          </nav>
        )}
        <div className="top-end">
          {user && (
            <>
              <NavLink to="/account" className="who">
                {user.name} <small>{user.role}</small>
              </NavLink>
              <button className="link-button" onClick={signOut}>
                Sign out
              </button>
            </>
          )}
          {session === null && (
            <>
              <NavLink to="/login">Sign in</NavLink>
              <Link to="/register" className="button small">
                Create account
              </Link>
            </>
          )}
        </div>
      </header>
      <main id="main">
        <Outlet />
      </main>
      <footer>
        <p>
          A student project for Bengaluru. Not run by BWSSB, the GBA or the district administration. Distances are
          estimates between locality centres.
        </p>
      </footer>
    </>
  );
}
