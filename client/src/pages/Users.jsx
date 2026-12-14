import { useState } from 'react';
import { api } from '../api.js';
import { Dialog, ErrorNote, Field, Loaded, Pager, Tabs } from '../components/ui.jsx';
import { useAction, useFetch } from '../hooks.js';
import { useSession } from '../session.jsx';
import { AccountFields } from './Register.jsx';

function NewStaff({ onClose, onDone }) {
  const { busy, error, fields, run } = useAction();
  return (
    <Dialog title="Add an official or admin" onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const body = Object.fromEntries(new FormData(e.target));
          run(async () => {
            await api.post('/admin/users', body);
            await onDone();
            onClose();
          });
        }}
      >
        <Field label="Role" name="role" as="select" error={fields.role}>
          <option value="official">Official</option>
          <option value="admin">Admin</option>
        </Field>
        <AccountFields fields={fields} />
        {Object.keys(fields).length === 0 && <ErrorNote error={error} />}
        <div className="actions">
          <button className="button" disabled={busy}>
            Add account
          </button>
          <button type="button" className="button quiet" onClick={onClose}>
            Go back
          </button>
        </div>
      </form>
    </Dialog>
  );
}

export default function Users() {
  const { user: me } = useSession();
  const [filter, setFilter] = useState({ role: '', search: '', page: 1 });
  const [adding, setAdding] = useState(false);
  const state = useFetch('/admin/users', filter);
  const { busy, error, run } = useAction();

  const toggle = (u) =>
    run(async () => {
      await api.patch(`/admin/users/${u.id}`, { active: !u.active });
      await state.reload();
    });

  return (
    <>
      <div className="page-head">
        <h1>Users</h1>
        <button className="button" onClick={() => setAdding(true)}>
          Add official or admin
        </button>
      </div>
      <Field
        label="Search by name or email"
        type="search"
        value={filter.search}
        onChange={(e) => setFilter({ ...filter, search: e.target.value, page: 1 })}
      />
      <Tabs
        label="Filter by role"
        value={filter.role}
        options={[
          ['', 'All'],
          ['citizen', 'Citizens'],
          ['operator', 'Operators'],
          ['official', 'Officials'],
          ['admin', 'Admins'],
        ]}
        onChange={(role) => setFilter({ ...filter, role, page: 1 })}
      />
      <ErrorNote error={error} />
      <Loaded state={state} empty={<p>No matching users.</p>}>
        {({ items, page, pages }) => (
          <>
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Access</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((u) => (
                    <tr key={u.id}>
                      <th scope="row">{u.name}</th>
                      <td>{u.email}</td>
                      <td>{u.role}</td>
                      <td>
                        {u.id === me.id ? (
                          'You'
                        ) : (
                          <button
                            className={`button small quiet ${u.active ? 'danger' : ''}`}
                            disabled={busy}
                            onClick={() => toggle(u)}
                            aria-label={`${u.active ? 'Deactivate' : 'Activate'} ${u.name}`}
                          >
                            {u.active ? 'Deactivate' : 'Activate'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager page={page} pages={pages} onPage={(p) => setFilter({ ...filter, page: p })} />
          </>
        )}
      </Loaded>
      {adding && <NewStaff onDone={state.reload} onClose={() => setAdding(false)} />}
    </>
  );
}
