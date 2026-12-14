import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { Badge, Dialog, ErrorNote, Field, Loaded, Pager, Tabs } from '../components/ui.jsx';
import { COMPLAINT_TYPES, litres, moment, rupees, STATUS } from '../format.js';
import { useAction, useFetch } from '../hooks.js';
import { useSession } from '../session.jsx';

const STANDARD_PENALTY = 5000; // the fine reported for breaking the 2024 price order

function DecisionDialog({ item, onClose, onDone }) {
  const [status, setStatus] = useState('resolved');
  const { busy, error, fields, run } = useAction();
  const upheld = status === 'resolved';
  const submit = (e) => {
    e.preventDefault();
    const form = new FormData(e.target);
    run(async () => {
      await api.patch(`/complaints/${item._id}`, {
        status,
        resolution: form.get('resolution'),
        penalty: upheld ? Number(form.get('penalty')) : 0,
        suspendOperator: upheld && form.get('suspend') === 'on',
      });
      await onDone();
      onClose();
    });
  };
  return (
    <Dialog title={`Decide case ${item.booking.code}`} onClose={onClose}>
      <form onSubmit={submit}>
        <Tabs
          label="Decision"
          value={status}
          options={[
            ['resolved', 'Uphold'],
            ['rejected', 'Reject'],
          ]}
          onChange={setStatus}
        />
        <Field
          label="Explanation"
          name="resolution"
          as="textarea"
          rows="3"
          hint="The citizen and the operator both see this"
          required
          error={fields.resolution}
        />
        {upheld && (
          <>
            <Field
              label="Penalty (₹)"
              name="penalty"
              type="number"
              inputMode="numeric"
              min="0"
              max="100000"
              defaultValue={item.type === 'overcharging' ? STANDARD_PENALTY : 0}
              required
              error={fields.penalty}
            />
            <label className="check">
              <input type="checkbox" name="suspend" />
              <span>
                Suspend this operator
                <small>Their unfinished jobs go back to other operators</small>
              </span>
            </label>
          </>
        )}
        {Object.keys(fields).length === 0 && <ErrorNote error={error} />}
        <div className="actions">
          <button className="button" disabled={busy}>
            {upheld ? 'Uphold complaint' : 'Reject complaint'}
          </button>
          <button type="button" className="button quiet" onClick={onClose}>
            Go back
          </button>
        </div>
      </form>
    </Dialog>
  );
}

function ResponseForm({ item, onDone }) {
  const { busy, error, run } = useAction();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const response = new FormData(e.target).get('response');
        run(async () => {
          await api.post(`/complaints/${item._id}/response`, { response });
          await onDone();
        });
      }}
    >
      <Field
        label="Your side of it"
        name="response"
        as="textarea"
        rows="2"
        hint="You can respond once"
        required
        error={error?.message}
      />
      <button className="button small" disabled={busy}>
        Send response
      </button>
    </form>
  );
}

function Case({ item, role, reload }) {
  const { busy, error, run } = useAction();
  const [deciding, setDeciding] = useState(false);
  const live = ['open', 'investigating'].includes(item.status);
  const b = item.booking;
  return (
    <li className="case">
      <div className="case-head">
        <h2>{COMPLAINT_TYPES[item.type]}</h2>
        {item.excessAmount > 0 && <span className="over">{rupees(item.excessAmount)} extra</span>}
        <Badge status={item.status} />
      </div>
      <p className="meta">
        <Link to={`/bookings/${b._id}`}>{b.code}</Link> · {litres(b.capacity)} to {b.locality} ·{' '}
        {item.operator.businessName} ({item.operator.vehicleNumber})
        {item.citizen && role === 'official' && ` · from ${item.citizen.name}`} · {moment(item.createdAt)}
      </p>
      <p>{item.description}</p>
      {item.operatorResponse && (
        <p className="quote">
          <strong>Operator:</strong> {item.operatorResponse}
        </p>
      )}
      {item.resolution && (
        <p className="quote">
          <strong>Decision:</strong> {item.resolution}
          {item.penalty > 0 && ` Penalty ${rupees(item.penalty)}.`}
        </p>
      )}
      <ErrorNote error={error} />
      {role === 'operator' && live && !item.operatorResponse && <ResponseForm item={item} onDone={reload} />}
      {role === 'official' && live && (
        <div className="actions">
          <button className="button small" onClick={() => setDeciding(true)}>
            Decide
          </button>
          {item.status === 'open' && (
            <button
              className="button small quiet"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await api.patch(`/complaints/${item._id}`, { status: 'investigating' });
                  await reload();
                })
              }
            >
              Start investigating
            </button>
          )}
        </div>
      )}
      {deciding && <DecisionDialog item={item} onDone={reload} onClose={() => setDeciding(false)} />}
    </li>
  );
}

export default function Complaints() {
  const { role } = useSession().user;
  const [filter, setFilter] = useState({ status: '', page: 1 });
  const state = useFetch('/complaints', filter);
  return (
    <>
      <div className="page-head">
        <h1>{role === 'operator' ? 'Complaints about you' : role === 'citizen' ? 'My complaints' : 'Complaints'}</h1>
      </div>
      <Tabs
        label="Filter by status"
        value={filter.status}
        options={[['', 'All'], ...['open', 'investigating', 'resolved', 'rejected'].map((s) => [s, STATUS[s]])]}
        onChange={(status) => setFilter({ status, page: 1 })}
      />
      <Loaded
        state={state}
        empty={
          <p>
            {filter.status
              ? 'Nothing with this status.'
              : role === 'citizen'
                ? 'No complaints. You can report a problem from any booking an operator has accepted.'
                : 'No complaints.'}
          </p>
        }
      >
        {({ items, page, pages }) => (
          <>
            <ul className="cases">
              {items.map((item) => (
                <Case key={item._id} item={item} role={role} reload={state.reload} />
              ))}
            </ul>
            <Pager page={page} pages={pages} onPage={(p) => setFilter({ ...filter, page: p })} />
          </>
        )}
      </Loaded>
    </>
  );
}
