import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { Badge, Dialog, ErrorNote, Field, Loaded } from '../components/ui.jsx';
import { day, litres, rupees } from '../format.js';
import { useAction, useFetch } from '../hooks.js';
import { useSession } from '../session.jsx';

function AcceptDialog({ job, onClose }) {
  const navigate = useNavigate();
  const { busy, error, fields, run } = useAction();
  const submit = (e) => {
    e.preventDefault();
    const quotedAmount = Number(new FormData(e.target).get('quotedAmount'));
    run(async () => {
      await api.post(`/bookings/${job.id}/accept`, { quotedAmount });
      navigate(`/bookings/${job.id}`);
    });
  };
  return (
    <Dialog title={`Take this job in ${job.locality}?`} onClose={onClose}>
      <form onSubmit={submit}>
        <Field
          label="Your total price (₹)"
          name="quotedAmount"
          type="number"
          inputMode="numeric"
          min="1"
          max={job.capAmount}
          defaultValue={job.capAmount}
          hint={`Price cap for ${job.distanceKm} km: ${rupees(job.capAmount)}`}
          required
          error={fields.quotedAmount}
        />
        {!fields.quotedAmount && <ErrorNote error={error} />}
        <div className="actions">
          <button className="button" disabled={busy}>
            Take job
          </button>
          <button type="button" className="button quiet" onClick={onClose}>
            Go back
          </button>
        </div>
      </form>
    </Dialog>
  );
}

const NOT_READY = {
  pending: ['Your details are being checked', 'An official is checking your permit. You can take jobs once verified.'],
  rejected: ['Your registration was rejected', 'Contact the water office to correct it.'],
  suspended: ['Your account is suspended', 'You cannot take jobs until an official lifts the suspension.'],
};

function Jobs({ operator }) {
  const state = useFetch('/bookings/open');
  const [chosen, setChosen] = useState(null);
  return (
    <>
      <p>
        {litres(operator.capacity)} jobs within 10 km of {operator.baseLocality}.
      </p>
      <Loaded
        state={state}
        empty={
          <>
            <p>No open jobs near you right now.</p>
            <button className="button quiet" onClick={state.reload}>
              Check again
            </button>
          </>
        }
      >
        {({ items }) => (
          <ul className="rows">
            {items.map((job) => (
              <li key={job.id} className="row">
                <span className="row-main">
                  <strong>{job.locality}</strong>
                  <span>
                    {day(job.neededOn)} · about {job.distanceKm} km
                  </span>
                  {job.priorityReason && <span>{job.priorityReason}</span>}
                </span>
                {job.priority === 'urgent' && <Badge status="urgent">Urgent</Badge>}
                <span className="row-price">up to {rupees(job.capAmount)}</span>
                <button className="button small" onClick={() => setChosen(job)}>
                  Take job
                </button>
              </li>
            ))}
          </ul>
        )}
      </Loaded>
      {chosen && (
        <AcceptDialog
          job={chosen}
          onClose={() => {
            setChosen(null);
            state.reload();
          }}
        />
      )}
    </>
  );
}

export default function OpenJobs() {
  const { session, refresh } = useSession();
  useEffect(() => {
    refresh(); // the verification status may have changed since sign-in
  }, []);
  const { operator } = session;
  const notReady = NOT_READY[operator.status];
  return (
    <>
      <div className="page-head">
        <h1>Open jobs</h1>
      </div>
      {notReady ? (
        <div className="empty">
          <h2>{notReady[0]}</h2>
          <p>{notReady[1]}</p>
          {operator.statusReason && <p>Reason given: {operator.statusReason}</p>}
        </div>
      ) : (
        <Jobs operator={operator} />
      )}
    </>
  );
}
