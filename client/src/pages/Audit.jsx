import { useState } from 'react';
import { Loaded, Pager } from '../components/ui.jsx';
import { moment } from '../format.js';
import { useFetch } from '../hooks.js';

const ACTIONS = {
  'user.create': 'Added account',
  'user.activate': 'Activated account',
  'user.deactivate': 'Deactivated account',
  'operator.verified': 'Verified operator',
  'operator.rejected': 'Rejected operator',
  'operator.suspended': 'Suspended operator',
  'complaint.investigating': 'Started investigating',
  'complaint.resolved': 'Upheld complaint',
  'complaint.rejected': 'Rejected complaint',
  'price_cap.update': 'Changed price cap',
};

export default function Audit() {
  const [page, setPage] = useState(1);
  const state = useFetch('/admin/audit', { page });
  return (
    <>
      <div className="page-head">
        <h1>Audit log</h1>
      </div>
      <p>Every decision made by officials and admins.</p>
      <Loaded state={state} empty={<p>Nothing recorded yet.</p>}>
        {({ items, pages }) => (
          <>
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    <th>When</th>
                    <th>Who</th>
                    <th>What</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((a) => (
                    <tr key={a._id}>
                      <td className="nowrap">{moment(a.createdAt)}</td>
                      <td>
                        {a.actor?.name} <small>{a.actor?.role}</small>
                      </td>
                      <td>{ACTIONS[a.action] ?? a.action}</td>
                      <td>{a.detail}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager page={page} pages={pages} onPage={setPage} />
          </>
        )}
      </Loaded>
    </>
  );
}
