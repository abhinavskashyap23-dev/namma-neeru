import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import Tanker from '../components/Tanker.jsx';
import { ErrorNote, Field, Loaded, Tabs } from '../components/ui.jsx';
import { istDay, litres, rupees } from '../format.js';
import { useAction, useFetch } from '../hooks.js';

export default function NewBooking() {
  const navigate = useNavigate();
  const prices = useFetch('/prices');
  const [capacity, setCapacity] = useState(6000);
  const [urgent, setUrgent] = useState(false);
  const { busy, error, fields, run } = useAction();

  const submit = (e) => {
    e.preventDefault();
    const { locality, address, neededOn, priorityReason } = Object.fromEntries(new FormData(e.target));
    run(async () => {
      const booking = await api.post('/bookings', {
        locality,
        address,
        neededOn,
        capacity,
        priority: urgent ? 'urgent' : 'normal',
        priorityReason,
      });
      navigate(`/bookings/${booking.id}`);
    });
  };

  return (
    <Loaded state={prices}>
      {({ caps, capacities, localities }) => {
        const [near, far] = ['0-5', '5-10'].map(
          (band) => caps.find((c) => c.capacity === capacity && c.band === band)?.amount,
        );
        return (
          <form className="panel" onSubmit={submit}>
            <h1>Book a tanker</h1>
            <Tabs
              label="Tanker size"
              value={capacity}
              options={capacities.map((c) => [c, litres(c)])}
              onChange={setCapacity}
            />
            <div className="size-preview">
              <Tanker capacity={capacity} />
              <p>
                You will pay at most <strong>{rupees(near)}</strong> if the tanker fills up within 5 km, or{' '}
                <strong>{rupees(far)}</strong> within 10 km.
              </p>
            </div>
            <div className="pair">
              <Field label="Locality" name="locality" as="select" required defaultValue="" error={fields.locality}>
                <option value="" disabled>
                  Choose
                </option>
                {localities.map((l) => (
                  <option key={l}>{l}</option>
                ))}
              </Field>
              <Field
                label="Needed on"
                name="neededOn"
                type="date"
                min={istDay()}
                max={istDay(14)}
                defaultValue={istDay(1)}
                required
                error={fields.neededOn}
              />
            </div>
            <Field
              label="Address"
              name="address"
              as="textarea"
              rows="2"
              autoComplete="street-address"
              hint="Shared only with the operator who accepts"
              required
              error={fields.address}
            />
            <label className="check">
              <input type="checkbox" checked={urgent} onChange={(e) => setUrgent(e.target.checked)} />
              <span>
                This is urgent
                <small>For hospitals, schools, care homes or a home with no water at all</small>
              </span>
            </label>
            {urgent && (
              <Field label="Why is it urgent?" name="priorityReason" required error={fields.priorityReason} />
            )}
            <ErrorNote error={error} />
            <button className="button" disabled={busy}>
              {busy ? 'Booking…' : 'Book tanker'}
            </button>
          </form>
        );
      }}
    </Loaded>
  );
}
