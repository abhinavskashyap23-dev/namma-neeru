import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { Badge, Dialog, ErrorNote, Field, Loaded, Tabs } from '../components/ui.jsx';
import { COMPLAINT_TYPES, day, litres, moment, rupees, STATUS } from '../format.js';
import { useAction, useFetch } from '../hooks.js';
import { useSession } from '../session.jsx';

function PaymentForm({ booking, onDone }) {
  const [rating, setRating] = useState(0);
  const { busy, error, fields, run } = useAction();
  const submit = (e) => {
    e.preventDefault();
    const value = new FormData(e.target).get('amountPaid');
    run(async () => {
      await api.post(`/bookings/${booking.id}/payment`, { amountPaid: Number(value), rating: rating || undefined });
      await onDone();
    });
  };
  return (
    <form className="card" onSubmit={submit}>
      <h2>What did you pay?</h2>
      <p>The agreed price was {rupees(booking.quotedAmount)}. If you paid more, we open a case for you.</p>
      <Field
        label="Amount paid (₹)"
        name="amountPaid"
        type="number"
        inputMode="numeric"
        min="0"
        required
        error={fields.amountPaid}
      />
      <Tabs
        label="Rate the operator out of 5"
        value={rating}
        options={[1, 2, 3, 4, 5].map((n) => [n, `${n}★`])}
        onChange={setRating}
      />
      {fields.rating && <p className="field-error">{fields.rating}</p>}
      {!fields.rating && !fields.amountPaid && <ErrorNote error={error} />}
      <button className="button" disabled={busy}>
        Confirm payment
      </button>
    </form>
  );
}

function ComplaintDialog({ booking, onClose, onDone }) {
  const { busy, error, fields, run } = useAction();
  const submit = (e) => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.target));
    run(async () => {
      await api.post('/complaints', { bookingId: booking.id, ...body });
      await onDone();
      onClose();
    });
  };
  return (
    <Dialog title="Report a problem" onClose={onClose}>
      <form onSubmit={submit}>
        <Field label="What went wrong?" name="type" as="select" required error={fields.type}>
          {Object.entries(COMPLAINT_TYPES).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </Field>
        <Field
          label="Describe it"
          name="description"
          as="textarea"
          rows="4"
          hint="At least 15 characters. Operators see this, but not your name."
          required
          error={fields.description}
        />
        {!fields.description && <ErrorNote error={error} />}
        <div className="actions">
          <button className="button" disabled={busy}>
            Send report
          </button>
          <button type="button" className="button quiet" onClick={onClose}>
            Go back
          </button>
        </div>
      </form>
    </Dialog>
  );
}

function CitizenPanel({ booking: b, reload }) {
  const { busy, error, run } = useAction();
  const [dialog, setDialog] = useState(null);
  const act = (path) => run(async () => {
    await api.post(`/bookings/${b.id}/${path}`);
    await reload();
  });

  return (
    <>
      {b.otp && (
        <div className="card code-card">
          <h2>Your delivery code</h2>
          <p className="code" data-testid="otp">
            {b.otp}
          </p>
          <p>Tell the driver only after the water is in your tank.</p>
          {b.otpLocked && (
            <p className="error-note">The wrong code was entered too many times. Make a new one to continue.</p>
          )}
          {b.status === 'on_the_way' && (
            <button className="button quiet" disabled={busy} onClick={() => act('otp')}>
              Make a new code
            </button>
          )}
        </div>
      )}
      {b.status === 'delivered' && b.amountPaid === undefined && <PaymentForm booking={b} onDone={reload} />}
      <ErrorNote error={error} />
      <div className="actions">
        {b.operator && !b.complaint && (
          <button className="button quiet" onClick={() => setDialog('complaint')}>
            Report a problem
          </button>
        )}
        {['requested', 'accepted'].includes(b.status) && (
          <button className="button quiet danger" onClick={() => setDialog('cancel')}>
            Cancel booking
          </button>
        )}
      </div>
      {dialog === 'complaint' && (
        <ComplaintDialog booking={b} onDone={reload} onClose={() => setDialog(null)} />
      )}
      {dialog === 'cancel' && (
        <Dialog title="Cancel this booking?" onClose={() => setDialog(null)}>
          <p>The operator is told straight away. You can book again at any time.</p>
          <ErrorNote error={error} />
          <div className="actions">
            <button
              className="button danger"
              disabled={busy}
              onClick={async () => (await act('cancel')) && setDialog(null)}
            >
              Cancel booking
            </button>
            <button className="button quiet" onClick={() => setDialog(null)}>
              Keep it
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}

function OperatorPanel({ booking: b, reload }) {
  const { busy, error, fields, run } = useAction();
  const [releasing, setReleasing] = useState(false);
  const [released, setReleased] = useState(false);

  if (released) {
    return (
      <p className="success-note" role="status">
        Job given up. <Link to="/jobs">See open jobs</Link>
      </p>
    );
  }
  if (b.status === 'accepted') {
    return (
      <div className="card">
        <h2>Ready to leave?</h2>
        {!releasing && <ErrorNote error={error} />}
        <div className="actions">
          <button
            className="button"
            disabled={busy}
            onClick={() =>
              run(async () => {
                await api.post(`/bookings/${b.id}/dispatch`);
                await reload();
              })
            }
          >
            Start delivery
          </button>
          <button className="button quiet" onClick={() => setReleasing(true)}>
            Give up job
          </button>
        </div>
        {releasing && (
          <Dialog title="Give up this job?" onClose={() => setReleasing(false)}>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const reason = new FormData(e.target).get('reason');
                run(async () => {
                  await api.post(`/bookings/${b.id}/release`, { reason });
                  setReleased(true);
                });
              }}
            >
              <Field label="Reason" name="reason" hint="The customer sees this" required error={fields.reason} />
              {!fields.reason && <ErrorNote error={error} />}
              <div className="actions">
                <button className="button" disabled={busy}>
                  Give up job
                </button>
                <button type="button" className="button quiet" onClick={() => setReleasing(false)}>
                  Keep it
                </button>
              </div>
            </form>
          </Dialog>
        )}
      </div>
    );
  }
  if (b.status === 'on_the_way') {
    return (
      <form
        className="card"
        onSubmit={(e) => {
          e.preventDefault();
          const otp = new FormData(e.target).get('otp');
          run(async () => {
            await api.post(`/bookings/${b.id}/deliver`, { otp });
            await reload();
          });
        }}
      >
        <h2>Water delivered?</h2>
        <Field
          label="Customer's 4-digit code"
          name="otp"
          inputMode="numeric"
          autoComplete="off"
          maxLength="4"
          pattern="\d{4}"
          required
          error={error?.message}
        />
        <button className="button" disabled={busy}>
          Confirm delivery
        </button>
      </form>
    );
  }
  return null;
}

export default function BookingDetail() {
  const { id } = useParams();
  const { role } = useSession().user;
  const state = useFetch(`/bookings/${id}`);

  return (
    <Loaded state={state}>
      {(b) => (
        <>
          <p>
            <Link to="/bookings">{role === 'operator' ? 'My jobs' : 'Bookings'}</Link>
          </p>
          <div className="page-head">
            <h1>
              {litres(b.capacity)} to {b.locality}
            </h1>
            <Badge status={b.expired ? 'cancelled' : b.status}>{b.expired ? 'Date passed' : undefined}</Badge>
          </div>
          <div className="detail">
            <div>
              {role === 'citizen' && <CitizenPanel booking={b} reload={state.reload} />}
              {role === 'operator' && <OperatorPanel booking={b} reload={state.reload} />}
              {b.complaint && (
                <div className="card">
                  <h2>
                    {COMPLAINT_TYPES[b.complaint.type]} <Badge status={b.complaint.status} />
                  </h2>
                  {b.complaint.excessAmount > 0 && <p>{rupees(b.complaint.excessAmount)} over the agreed price.</p>}
                  <p>{b.complaint.resolution || 'An official will review this case.'}</p>
                  <Link to="/complaints">See complaints</Link>
                </div>
              )}
              <h2>Progress</h2>
              <ol className="timeline">
                {b.history.map((h, i) => (
                  <li key={i}>
                    <strong>{STATUS[h.status]}</strong>
                    {h.note && <span>{h.note}</span>}
                    <time dateTime={h.at}>{moment(h.at)}</time>
                  </li>
                ))}
              </ol>
            </div>
            <dl className="facts card">
              <dt>Booking</dt>
              <dd>{b.code}</dd>
              <dt>Needed on</dt>
              <dd>{day(b.neededOn)}</dd>
              {b.priority === 'urgent' && (
                <>
                  <dt>Urgent because</dt>
                  <dd>{b.priorityReason}</dd>
                </>
              )}
              {b.address && (
                <>
                  <dt>Address</dt>
                  <dd>{b.address}</dd>
                </>
              )}
              {b.citizen && (
                <>
                  <dt>Customer</dt>
                  <dd>
                    {b.citizen.name}
                    {b.citizen.phone && <a href={`tel:+91${b.citizen.phone}`}>{b.citizen.phone}</a>}
                  </dd>
                </>
              )}
              {b.operator && (
                <>
                  <dt>Operator</dt>
                  <dd>
                    {b.operator.businessName}
                    <span>
                      {b.operator.vehicleNumber}
                      {b.operator.rating && ` · ${b.operator.rating}★ from ${b.operator.ratingCount}`}
                    </span>
                    {b.operator.phone && <a href={`tel:+91${b.operator.phone}`}>{b.operator.phone}</a>}
                  </dd>
                  <dt>Agreed price</dt>
                  <dd>
                    <strong>{rupees(b.quotedAmount)}</strong>
                    <span>
                      Price cap {rupees(b.capAmount)} for about {b.distanceKm} km
                    </span>
                  </dd>
                </>
              )}
              {b.amountPaid !== undefined && (
                <>
                  <dt>Paid</dt>
                  <dd className={b.amountPaid > b.quotedAmount ? 'over' : ''}>{rupees(b.amountPaid)}</dd>
                </>
              )}
            </dl>
          </div>
        </>
      )}
    </Loaded>
  );
}
