import { useState } from 'react';
import { api } from '../api.js';
import { Badge, Dialog, ErrorNote, Field, Loaded, Tabs } from '../components/ui.jsx';
import { litres, STATUS } from '../format.js';
import { useAction, useFetch } from '../hooks.js';
import { useSession } from '../session.jsx';

const ACTIONS = {
  pending: ['verified', 'rejected'],
  verified: ['suspended'],
  suspended: ['verified'],
  rejected: ['verified'],
};
const VERB = { verified: 'Verify', rejected: 'Reject', suspended: 'Suspend' };

function Row({ operator: o, canEdit, reload }) {
  const { busy, error, fields, run } = useAction();
  const [asking, setAsking] = useState(null);
  const change = (status, reason) =>
    run(async () => {
      await api.patch(`/operators/${o._id}`, { status, reason });
      await reload();
      setAsking(null);
    });
  return (
    <li className="case">
      <div className="case-head">
        <h2>{o.businessName}</h2>
        <Badge status={o.status} />
      </div>
      <p className="meta">
        {o.vehicleNumber} · {litres(o.capacity)} · fills up in {o.baseLocality}
        {o.ratingCount > 0 && ` · ${(o.ratingTotal / o.ratingCount).toFixed(1)}★ from ${o.ratingCount}`}
      </p>
      <p>
        Permit {o.permitNumber}. Source: {o.waterSource}. Contact: {o.user.name}, {o.user.phone}, {o.user.email}.
      </p>
      {o.statusReason && <p className="quote">{o.statusReason}</p>}
      {!asking && <ErrorNote error={error} />}
      {canEdit && (
        <div className="actions">
          {ACTIONS[o.status].map((s) => (
            <button
              key={s}
              className={`button small ${s === 'verified' ? '' : 'quiet danger'}`}
              disabled={busy}
              onClick={() => (s === 'verified' ? change(s) : setAsking(s))}
            >
              {s === 'verified' && o.status === 'suspended' ? 'Lift suspension' : VERB[s]}
            </button>
          ))}
        </div>
      )}
      {asking && (
        <Dialog title={`${VERB[asking]} ${o.businessName}?`} onClose={() => setAsking(null)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              change(asking, new FormData(e.target).get('reason'));
            }}
          >
            <Field label="Reason" name="reason" hint="The operator sees this" required error={fields.reason} />
            {!fields.reason && <ErrorNote error={error} />}
            <div className="actions">
              <button className="button danger" disabled={busy}>
                {VERB[asking]} operator
              </button>
              <button type="button" className="button quiet" onClick={() => setAsking(null)}>
                Go back
              </button>
            </div>
          </form>
        </Dialog>
      )}
    </li>
  );
}

export default function Operators() {
  const { role } = useSession().user;
  const [status, setStatus] = useState('');
  const state = useFetch('/operators', { status });
  return (
    <>
      <div className="page-head">
        <h1>Operators</h1>
      </div>
      {role === 'admin' && <p>Officials verify and suspend operators. Admins can only view them.</p>}
      <Tabs
        label="Filter by status"
        value={status}
        options={[['', 'All'], ...Object.keys(ACTIONS).map((s) => [s, STATUS[s]])]}
        onChange={setStatus}
      />
      <Loaded state={state} empty={<p>No operators here.</p>}>
        {({ items }) => (
          <ul className="cases">
            {items.map((o) => (
              <Row key={o._id} operator={o} canEdit={role === 'official'} reload={state.reload} />
            ))}
          </ul>
        )}
      </Loaded>
    </>
  );
}
