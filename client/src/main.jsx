import '@fontsource-variable/anek-latin/wdth.css';
import '@fontsource-variable/anek-kannada/wdth.css';
import './styles.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import { SessionProvider, useSession } from './session.jsx';
import Account from './pages/Account.jsx';
import Audit from './pages/Audit.jsx';
import BookingDetail from './pages/BookingDetail.jsx';
import Bookings from './pages/Bookings.jsx';
import Complaints from './pages/Complaints.jsx';
import Home from './pages/Home.jsx';
import Login from './pages/Login.jsx';
import NewBooking from './pages/NewBooking.jsx';
import OpenJobs from './pages/OpenJobs.jsx';
import Operators from './pages/Operators.jsx';
import Overview from './pages/Overview.jsx';
import PriceCaps from './pages/PriceCaps.jsx';
import Register from './pages/Register.jsx';
import Users from './pages/Users.jsx';

const START = { citizen: '/bookings', operator: '/jobs', official: '/overview', admin: '/overview' };

/** Hides pages a role cannot use. The API enforces the same rules on every request. */
function Only({ roles, children }) {
  const { session, user } = useSession();
  if (session === undefined) return <p className="loading">Loading…</p>;
  if (!session) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to={START[user.role]} replace />;
  return children;
}

function Guest({ children }) {
  const { session, user } = useSession();
  if (session === undefined) return <p className="loading">Loading…</p>;
  return session ? <Navigate to={START[user.role]} replace /> : children;
}

const PAGES = [
  ['/bookings', <Bookings />],
  ['/bookings/new', <NewBooking />, ['citizen']],
  ['/bookings/:id', <BookingDetail />],
  ['/jobs', <OpenJobs />, ['operator']],
  ['/complaints', <Complaints />],
  ['/overview', <Overview />, ['official', 'admin']],
  ['/operators', <Operators />, ['official', 'admin']],
  ['/prices', <PriceCaps />, ['official']],
  ['/users', <Users />, ['admin']],
  ['/audit', <Audit />, ['admin']],
  ['/account', <Account />],
];

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <SessionProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="/login" element={<Guest><Login /></Guest>} />
            <Route path="/register" element={<Guest><Register /></Guest>} />
            {PAGES.map(([path, page, roles]) => (
              <Route key={path} path={path} element={<Only roles={roles}>{page}</Only>} />
            ))}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </SessionProvider>
    </BrowserRouter>
  </StrictMode>,
);
