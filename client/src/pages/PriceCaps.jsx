import { useState } from 'react';
import { api } from '../api.js';
import { ErrorNote, Field, Loaded } from '../components/ui.jsx';
import { litres, moment } from '../format.js';
import { useAction, useFetch } from '../hooks.js';

function CapForm({ cap, reload }) {
  const { busy, error, fields, run } = useAction();
  const [amount, setAmount] = useState(String(cap.amount));
  const changed = amount !== String(cap.amount);
  return (
    <form
      className="cap-form"
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          await api.put(`/prices/${cap._id}`, { amount: Number(amount) });
          await reload();
        });
      }}
    >
      <Field
        label={cap.band === '0-5' ? 'Up to 5 km (₹)' : '5 to 10 km (₹)'}
        type="number"
        inputMode="numeric"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        required
        error={fields.amount}
        hint={`Last changed ${moment(cap.updatedAt)}`}
      />
      <button className="button small" disabled={busy || !changed}>
        Save
      </button>
      {!fields.amount && <ErrorNote error={error} />}
    </form>
  );
}

export default function PriceCaps() {
  const state = useFetch('/prices');
  return (
    <>
      <div className="page-head">
        <h1>Price caps</h1>
      </div>
      <p>New caps apply to jobs accepted from now on. Prices already agreed stay as they are.</p>
      <Loaded state={state}>
        {({ caps, capacities }) =>
          capacities.map((c) => (
            <section key={c} className="cap-row">
              <h2>{litres(c)}</h2>
              {caps
                .filter((cap) => cap.capacity === c)
                .map((cap) => (
                  <CapForm key={cap._id} cap={cap} reload={state.reload} />
                ))}
            </section>
          ))
        }
      </Loaded>
    </>
  );
}
