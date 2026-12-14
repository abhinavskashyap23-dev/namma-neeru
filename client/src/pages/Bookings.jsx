import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge, Loaded, Pager, Tabs } from '../components/ui.jsx';
import { day, litres, rupees, STATUS } from '../format.js';
import { useFetch } from '../hooks.js';
import { useSession } from '../session.jsx';

const TITLES = { citizen: 'My bookings', operator: 'My jobs' };

export default function Bookings() {
  const { role } = useSession().user;
  const [filter, setFilter] = useState({ status: '', page: 1 });
  const state = useFetch('/bookings', filter);
  const statuses = ['requested', 'accepted', 'on_the_way', 'delivered', 'cancelled'].filter(
    (s) => role !== 'operator' || s !== 'requested',
  );

  return (
    <>
      <div className="page-head">
        <h1>{TITLES[role] ?? 'All bookings'}</h1>
        {role === 'citizen' && (
          <Link className="button" to="/bookings/new">
            Book a tanker
          </Link>
        )}
      </div>
      <Tabs
        label="Filter by status"
        value={filter.status}
        options={[['', 'All'], ...statuses.map((s) => [s, STATUS[s]])]}
        onChange={(status) => setFilter({ status, page: 1 })}
      />
      <Loaded
        state={state}
        empty={
          filter.status ? (
            <p>Nothing with this status.</p>
          ) : (
            <p>
              {role === 'citizen' && 'No bookings yet. Book a tanker and verified operators nearby will see it.'}
              {role === 'operator' && (
                <>
                  You have not taken any jobs yet. <Link to="/jobs">See open jobs</Link>
                </>
              )}
              {!TITLES[role] && 'No bookings have been made yet.'}
            </p>
          )
        }
      >
        {({ items, page, pages }) => (
          <>
            <ul className="rows">
              {items.map((b) => (
                <li key={b.id}>
                  <Link to={`/bookings/${b.id}`} className="row">
                    <span className="row-main">
                      <strong>
                        {litres(b.capacity)} to {b.locality}
                      </strong>
                      <span>
                        {day(b.neededOn)} · {b.code}
                        {b.operator && role !== 'operator' && ` · ${b.operator.businessName}`}
                      </span>
                    </span>
                    {b.quotedAmount && <span className="row-price">{rupees(b.quotedAmount)}</span>}
                    {b.priority === 'urgent' && <Badge status="urgent">Urgent</Badge>}
                    <Badge status={b.expired ? 'cancelled' : b.status}>
                      {b.expired ? 'Date passed' : undefined}
                    </Badge>
                  </Link>
                </li>
              ))}
            </ul>
            <Pager page={page} pages={pages} onPage={(p) => setFilter({ ...filter, page: p })} />
          </>
        )}
      </Loaded>
    </>
  );
}
