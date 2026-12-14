import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import Tanker from '../components/Tanker.jsx';
import { ErrorNote, Field, Tabs } from '../components/ui.jsx';
import { litres, rupees } from '../format.js';
import { useFetch } from '../hooks.js';
import { useSession } from '../session.jsx';

function PriceCheck({ localities, capacities }) {
  const [form, setForm] = useState({ from: 'HSR Layout', to: 'Koramangala', capacity: 6000 });
  const [charged, setCharged] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let current = true;
    api
      .get('/prices/check', form)
      .then((r) => current && (setResult(r), setError(null)))
      .catch((e) => current && setError(e));
    return () => {
      current = false;
    };
  }, [form]);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const options = localities.map((l) => <option key={l}>{l}</option>);
  const cap = result?.cap;
  const over = cap && charged !== '' ? Number(charged) - cap.amount : null;

  return (
    <section className="checker" aria-label="Price check">
      <div className="checker-form">
        <Tabs
          label="Tanker size"
          value={form.capacity}
          options={capacities.map((c) => [c, litres(c)])}
          onChange={(capacity) => setForm({ ...form, capacity })}
        />
        <div className="pair">
          <Field label="Tanker fills up in" as="select" value={form.from} onChange={set('from')}>
            {options}
          </Field>
          <Field label="Delivered to" as="select" value={form.to} onChange={set('to')}>
            {options}
          </Field>
        </div>
        <Field
          label="What were you charged? (₹, optional)"
          type="number"
          inputMode="numeric"
          min="0"
          value={charged}
          onChange={(e) => setCharged(e.target.value)}
        />
      </div>
      <div className="checker-result" aria-live="polite">
        <Tanker capacity={form.capacity} />
        <ErrorNote error={error} />
        {cap && (
          <>
            <p className="cap-label">The most you should pay</p>
            <p className="cap-price">{rupees(cap.amount)}</p>
            <p>
              About {result.distanceKm} km, in the {cap.band} km band.
            </p>
            {over !== null && (
              <p className={over > 0 ? 'verdict over' : 'verdict fair'}>
                {over > 0 ? `${rupees(over)} over the cap` : 'Within the cap'}
              </p>
            )}
          </>
        )}
        {result && !cap && (
          <>
            <p className="cap-label">No price cap applies</p>
            <p>
              That is about {result.distanceKm} km. The order covers tankers up to 10 km away, so look for a closer
              one.
            </p>
          </>
        )}
      </div>
    </section>
  );
}

export default function Home() {
  const prices = useFetch('/prices');
  const { user } = useSession();
  const caps = prices.data?.caps ?? [];
  const amount = (capacity, band) => {
    const cap = caps.find((c) => c.capacity === capacity && c.band === band);
    return cap ? rupees(cap.amount) : '–';
  };

  return (
    <div className="home">
      <div className="hero">
        <h1>Is your water tanker price fair?</h1>
        <p>
          Bengaluru set price caps on private tankers in 2024. Check your price here, then book a verified tanker that
          cannot quote you more.
        </p>
        {!user && (
          <Link to="/register" className="button">
            Book a tanker
          </Link>
        )}
      </div>

      <ErrorNote error={prices.error} />
      {prices.data && <PriceCheck {...prices.data} />}

      <section className="two-col">
        <div>
          <h2>The price caps</h2>
          <table>
            <thead>
              <tr>
                <th>Tanker</th>
                <th className="num">Up to 5 km</th>
                <th className="num">5 to 10 km</th>
              </tr>
            </thead>
            <tbody>
              {prices.data?.capacities.map((c) => (
                <tr key={c}>
                  <th scope="row">{litres(c)}</th>
                  <td className="num">{amount(c, '0-5')}</td>
                  <td className="num">{amount(c, '5-10')}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="hint">
            Starting values follow the Bengaluru Urban district order of March 2024. Confirm current rates with the
            district administration.
          </p>
        </div>
        <div>
          <h2>How a booking works</h2>
          <ol className="steps">
            <li>
              <strong>Ask for water.</strong> Say where, when and how much. Urgent needs go to the top.
            </li>
            <li>
              <strong>A verified operator accepts.</strong> You see the price first, and it can never exceed the cap.
            </li>
            <li>
              <strong>Give the code at the door.</strong> The delivery only counts once your 4-digit code is entered.
            </li>
            <li>
              <strong>Say what you paid.</strong> If it was more than agreed, a case opens for officials by itself.
            </li>
          </ol>
        </div>
      </section>
    </div>
  );
}
