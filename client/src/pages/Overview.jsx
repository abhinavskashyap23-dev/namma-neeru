import { Link } from 'react-router-dom';
import { Loaded } from '../components/ui.jsx';
import { litres, rupees } from '../format.js';
import { useFetch } from '../hooks.js';
import { useSession } from '../session.jsx';

export default function Overview() {
  const state = useFetch('/insights');
  const { role } = useSession().user;
  return (
    <>
      <div className="page-head">
        <h1>Overview</h1>
      </div>
      <Loaded state={state}>
        {(d) => {
          const most = Math.max(1, ...d.demand.map((x) => x.litres));
          const todo = [
            [d.openComplaints, d.openComplaints === 1 ? 'complaint to decide' : 'complaints to decide', role === 'official' && '/complaints'],
            [d.pendingOperators, d.pendingOperators === 1 ? 'operator to check' : 'operators to check', '/operators'],
            [d.waiting, d.waiting === 1 ? 'booking waiting for a tanker' : 'bookings waiting for a tanker', role === 'official' && '/bookings'],
          ];
          return (
            <>
              <ul className="todo">
                {todo.map(([n, label, to]) => (
                  <li key={label}>
                    <strong>{n}</strong> {to ? <Link to={to}>{label}</Link> : label}
                  </li>
                ))}
              </ul>
              <div className="two-col">
                <section>
                  <h2>Water requested by locality</h2>
                  {d.demand.length === 0 && <p>No bookings yet.</p>}
                  <table className="bars">
                    <thead className="sr-only">
                      <tr>
                        <th>Locality</th>
                        <th>Litres requested</th>
                      </tr>
                    </thead>
                    <tbody>
                      {d.demand.map((x) => (
                        <tr key={x.locality} title={`${x.bookings} ${x.bookings === 1 ? 'booking' : 'bookings'}`}>
                          <th scope="row">{x.locality}</th>
                          <td>
                            <span className="bar" style={{ width: `${(x.litres / most) * 72}%` }} />
                            <span>{litres(x.litres)}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </section>
                <section>
                  <h2>Are the caps holding?</h2>
                  <p className="finding">
                    {d.paymentsReported === 0
                      ? 'No payments reported yet.'
                      : `${d.paymentsOverCap} of ${d.paymentsReported} reported payments broke the cap.`}
                  </p>
                  <dl className="facts">
                    <dt>Overcharging reported</dt>
                    <dd>{rupees(d.excessReported)}</dd>
                    <dt>Deliveries confirmed</dt>
                    <dd>{d.deliveries}</dd>
                    <dt>Water delivered</dt>
                    <dd>{litres(d.litresDelivered)}</dd>
                  </dl>
                </section>
              </div>
            </>
          );
        }}
      </Loaded>
    </>
  );
}
